// src/services/keywordScoring.ts
//
// Bu dosya, API'den (DataForSEO Labs) dönen ham kelime metriklerini alıp
// runtime'da LLM KULLANMADAN, tamamen sayısal bir "Fırsat Skoru" (Opportunity Score)
// ile değerlendirir ve çöp/alakasız kelimeleri string-match kurallarıyla eler.

import type { KeywordData, SearchIntent, TabType } from "../data/mockKeywords";

export interface KeywordMetrics {
  keyword: string;
  searchVolume: number;
  difficulty: number; // 0-100
  cpc: number; // USD cinsinden
  competition: number; // 0.0 - 1.0 arası
  // Sağlayıcıdan (DataForSEO) geliyorsa taşınır; yoksa aşağıda heuristik olarak türetilir.
  intent?: SearchIntent;
  category?: string;
  trend?: number[];
}

export interface AnalyzedKeyword extends KeywordMetrics {
  opportunityScore: number;
  isValuable: boolean;
  rejectionReason?: string;
}

// ─── Ayarlanabilir Ağırlıklar ve Sınırlar ──────────────────────────────────
//
// Mantık: Yüksek hacim + düşük zorluk + yüksek ticari değer (CPC) = yüksek fırsat.
// Zorluğa en yüksek ağırlığı (0.45) verdik çünkü küçük/yeni bir sitenin sıralama
// şansı, hacimden bile önce zorluk seviyesine bağlıdır — çok yüksek hacimli ama
// aşırı rekabetli bir kelimeyi kovalamak pratikte kaybedilen zaman demektir.
// Hacme 0.40 verdik çünkü nihayetinde trafiğin büyüklüğünü o belirliyor.
// CPC'ye sadece 0.15 verdik: yalnızca "bu kelime ticari olarak değerli mi" sinyali
// olarak kullanılıyor, tek başına belirleyici olmamalı (bilgi amaçlı aramalar da değerlidir).
const SCORING_CONFIG = {
  WEIGHT_VOLUME: 0.4,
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
  "porno", "sex", "bahis", "casino", "bonus",
];

/**
 * Kelimenin temel metin filtrelerinden geçip geçmediğini kontrol eder.
 */
function isValidKeyword(keyword: string, seedKeyword: string): { valid: boolean; reason?: string } {
  const normalizedKw = keyword.toLowerCase();
  const normalizedSeed = seedKeyword.toLowerCase();

  // 1. Kök kelimeyi (seed) barındırıyor mu?
  const seedParts = normalizedSeed.split(" ").filter(Boolean);
  const hasSeedConnection = seedParts.length === 0 || seedParts.some((part) => normalizedKw.includes(part));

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

  // 4. Aynı kelimenin/karakterin anlamsız tekrarı (örn: "araba araba araba")
  const words = normalizedKw.split(" ").filter(Boolean);
  const uniqueRatio = new Set(words).size / Math.max(words.length, 1);
  if (words.length > 2 && uniqueRatio < 0.6) {
    return { valid: false, reason: "Anlamsız kelime tekrarı içeriyor." };
  }

  return { valid: true };
}

/**
 * 0-100 arası "Fırsat Skoru" (Opportunity Score) hesaplar.
 */
function calculateOpportunityScore(metrics: KeywordMetrics): number {
  // 1. Hacim Skoru (Logaritmik) — düz oransal kullanırsak 90K ile 100K neredeyse
  // aynı görünmesi gerekirken 500 ile 5000 arasındaki farkı kaybederiz; log ölçek
  // küçük/orta hacimli ama gerçek fırsat olan kelimeleri de görünür kılar.
  const safeVolume = Math.max(metrics.searchVolume, 1);
  const logVolume = Math.log10(safeVolume);
  const maxLog = Math.log10(SCORING_CONFIG.MAX_EXPECTED_VOLUME);
  let volumeScore = (logVolume / maxLog) * 100;
  if (volumeScore > 100) volumeScore = 100;

  // 2. Zorluk Skoru (Ters Orantılı) — Zorluk 80 ise skor 20, zorluk 10 ise skor 90.
  const difficultyScore = 100 - metrics.difficulty;

  // 3. CPC (Ticari Değer) Skoru — 10 doları tavan kabul edip 0-100 arasına çekeriz.
  let cpcScore = (metrics.cpc / SCORING_CONFIG.MAX_EXPECTED_CPC) * 100;
  if (cpcScore > 100) cpcScore = 100;

  const finalScore =
    volumeScore * SCORING_CONFIG.WEIGHT_VOLUME +
    difficultyScore * SCORING_CONFIG.WEIGHT_DIFFICULTY +
    cpcScore * SCORING_CONFIG.WEIGHT_CPC;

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
    const validation = isValidKeyword(kw.keyword, seedKeyword);

    if (!validation.valid) {
      analyzedData.push({ ...kw, opportunityScore: 0, isValuable: false, rejectionReason: validation.reason });
      continue;
    }

    if (kw.searchVolume < SCORING_CONFIG.MIN_VOLUME) {
      analyzedData.push({
        ...kw,
        opportunityScore: 0,
        isValuable: false,
        rejectionReason: "Arama hacmi belirlenen alt sınırın altında.",
      });
      continue;
    }

    const score = calculateOpportunityScore(kw);
    analyzedData.push({ ...kw, opportunityScore: score, isValuable: score >= SCORING_CONFIG.PASS_THRESHOLD });
  }

  return analyzedData.filter((k) => k.isValuable).sort((a, b) => b.opportunityScore - a.opportunityScore);
}

// ─── KeywordData Adaptörü ───────────────────────────────────────────────────
//
// UI (App.tsx) mock veriyle çalışırken KeywordData tipini bekliyor
// (trend, intent, serpFeatures, relevance, category alanları dahil).
// AnalyzedKeyword bunların bir kısmını içermiyor (SERP özellikleri API'den
// gelmez, ayrı bir SERP endpoint'i gerekir). Burada eksik alanları güvenli
// varsayılanlarla dolduruyoruz ki App.tsx'te `as any` kullanmaya gerek kalmasın.

function inferIntentFromKeyword(keyword: string): SearchIntent {
  const k = keyword.toLowerCase();
  if (/\b(fiyat|fiyatı|satın al|sipariş|indirim|kampanya|kirala)\b/.test(k)) return "T";
  if (/\b(en iyi|öneri|karşılaştır|hangisi|inceleme|yorum)\b/.test(k)) return "C";
  if (/\b(yakınımda|yakın|adres|şube)\b/.test(k)) return "L";
  if (/\b(nasıl|nedir|neden|ne zaman|kaç)\b/.test(k)) return "I";
  return "I";
}

function flatTrendFromVolume(volume: number): number[] {
  // Aylık arama geçmişi API'den gelmediyse, mevcut hacme yakın düz bir çizgi
  // üretiriz (rastgele/uydurma dalgalanma koymuyoruz — yanıltıcı olur).
  return Array.from({ length: 12 }, () => volume);
}

export function toKeywordData(
  analyzed: AnalyzedKeyword,
  fallbackCategory: string,
  tab: TabType
): KeywordData {
  return {
    keyword: analyzed.keyword,
    difficulty: analyzed.difficulty,
    searchVolume: analyzed.searchVolume,
    trend: analyzed.trend && analyzed.trend.length > 0 ? analyzed.trend : flatTrendFromVolume(analyzed.searchVolume),
    intent: analyzed.intent ?? inferIntentFromKeyword(analyzed.keyword),
    serpFeatures: [], // SERP özellikleri ayrı bir DataForSEO SERP endpoint'i gerektirir, kapsam dışı
    cpc: analyzed.cpc,
    competition: analyzed.competition,
    relevance: Math.min(1, analyzed.opportunityScore / 100),
    category: analyzed.category ?? fallbackCategory,
  };
}

export function toKeywordDataList(
  analyzedList: AnalyzedKeyword[],
  fallbackCategory: string,
  tab: TabType
): KeywordData[] {
  return analyzedList.map((a) => toKeywordData(a, fallbackCategory, tab));
}