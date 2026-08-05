export interface KeywordMetrics {
    keyword: string;
    searchVolume: number;
    difficulty: number; // 0-100
    cpc: number; // USD cinsinden
    competition: number; // 0.0 - 1.0 arası
  }
  
  export interface AnalyzedKeyword extends KeywordMetrics {
    opportunityScore: number;
    isValuable: boolean;
    rejectionReason?: string;
  }
  
  // Ayarlanabilir Ağırlıklar ve Sınırlar
  const SCORING_CONFIG = {
    WEIGHT_VOLUME: 0.40,
    WEIGHT_DIFFICULTY: 0.45,
    WEIGHT_CPC: 0.15,
    MIN_VOLUME: 50,
    MAX_EXPECTED_VOLUME: 100000, // Logaritmik tavan (100k üzeri aynı sayılır)
    MAX_EXPECTED_CPC: 10, // 10 USD ve üzeri en yüksek ticari puanı alır
    PASS_THRESHOLD: 50, // 100 üzerinden 50 alan kelimeler "Değerli" kabul edilir
  };
  
  // Çöp kelimeleri eleyeceğimiz Negative Keyword Listesi
  const BLACKLIST = [
    "ücretsiz", "bedava", "crack", "torrent", "hile", "şifresiz", "apk", "izle",
  ];
  
  /**
   * Kelimenin temel metin filtrelerinden geçip geçmediğini kontrol eder.
   */
  function isValidKeyword(keyword: string, seedKeyword: string): { valid: boolean; reason?: string } {
    const normalizedKw = keyword.toLowerCase();
    const normalizedSeed = seedKeyword.toLowerCase();
  
    // 1. Kök kelimeyi (seed) barındırıyor mu?
    const seedParts = normalizedSeed.split(" ");
    const hasSeedConnection = seedParts.some((part) => normalizedKw.includes(part));
    
    if (!hasSeedConnection) {
      return { valid: false, reason: "Kök kelime ile anlamsal bağ bulunamadı." };
    }
  
    // 2. Kara listedeki (blacklist) çöp kelimeleri içeriyor mu?
    const hasBlacklistedWord = BLACKLIST.some((badWord) => normalizedKw.includes(badWord));
    if (hasBlacklistedWord) {
      return { valid: false, reason: "Kara listedeki istenmeyen kelimeleri içeriyor." };
    }
  
    // 3. Çok uzun ve anlamsız kuyruklar (Örn: 8 kelimeden uzunsa çöp say)
    if (normalizedKw.split(" ").length > 8) {
      return { valid: false, reason: "Arama terimi gereğinden fazla uzun (Spam şüphesi)." };
    }
  
    return { valid: true };
  }
  
  /**
   * 0-100 arası "Fırsat Skoru" (Opportunity Score) hesaplar.
   */
  function calculateOpportunityScore(metrics: KeywordMetrics): number {
    // 1. Hacim Skoru (Logaritmik)
    // Math.log10(100) = 2, Math.log10(100000) = 5
    // Veriyi 0-100 arasına normalize ediyoruz.
    const safeVolume = Math.max(metrics.searchVolume, 1);
    const logVolume = Math.log10(safeVolume);
    const maxLog = Math.log10(SCORING_CONFIG.MAX_EXPECTED_VOLUME);
    let volumeScore = (logVolume / maxLog) * 100;
    if (volumeScore > 100) volumeScore = 100;
  
    // 2. Zorluk Skoru (Ters Orantılı)
    // Zorluk 80 ise skor 20 olur. Zorluk 10 ise skor 90 olur.
    const difficultyScore = 100 - metrics.difficulty;
  
    // 3. CPC (Ticari Değer) Skoru
    // 10 doları tavan kabul edip 0-100 arasına çekeriz.
    let cpcScore = (metrics.cpc / SCORING_CONFIG.MAX_EXPECTED_CPC) * 100;
    if (cpcScore > 100) cpcScore = 100;
  
    // Toplam Ağırlıklı Skoru Hesapla
    const finalScore = 
      (volumeScore * SCORING_CONFIG.WEIGHT_VOLUME) +
      (difficultyScore * SCORING_CONFIG.WEIGHT_DIFFICULTY) +
      (cpcScore * SCORING_CONFIG.WEIGHT_CPC);
  
    return Math.round(finalScore);
  }
  
  /**
   * API'den gelen ham listeyi işleyip değerli olanları döndürür.
   */
  export function analyzeAndFilterKeywords(
    rawKeywords: KeywordMetrics[],
    seedKeyword: string
  ): AnalyzedKeyword[] {
    const analyzedData: AnalyzedKeyword[] = [];
  
    for (const kw of rawKeywords) {
      // LLM olmadan String matching ile mantık kontrolü
      const validation = isValidKeyword(kw.keyword, seedKeyword);
      
      if (!validation.valid) {
        analyzedData.push({
          ...kw,
          opportunityScore: 0,
          isValuable: false,
          rejectionReason: validation.reason,
        });
        continue;
      }
  
      // Eğer hacim bizim dip sınırımızın (50) altındaysa direkt ele
      if (kw.searchVolume < SCORING_CONFIG.MIN_VOLUME) {
        analyzedData.push({
          ...kw,
          opportunityScore: 0,
          isValuable: false,
          rejectionReason: "Arama hacmi belirlenen alt sınırın altında.",
        });
        continue;
      }
  
      // Matematiksel Skorlama
      const score = calculateOpportunityScore(kw);
  
      analyzedData.push({
        ...kw,
        opportunityScore: score,
        isValuable: score >= SCORING_CONFIG.PASS_THRESHOLD,
      });
    }
  
    // Sadece değerli olanları yüksek skordan düşüğe doğru sıralayıp dönüyoruz
    return analyzedData
      .filter((k) => k.isValuable)
      .sort((a, b) => b.opportunityScore - a.opportunityScore);
  }