export type SearchIntent = "I" | "N" | "C" | "T" | "L";
export type SerpFeature = "video" | "images" | "reviews" | "paa" | "local" | "sitelinks" | "featured" | "ads";
export type TabType = "similar" | "related" | "questions" | "low_volume";

export interface KeywordData {
  keyword: string;
  difficulty: number;
  searchVolume: number;
  trend: number[];
  intent: SearchIntent;
  serpFeatures: SerpFeature[];
  cpc: number;
  competition: number;
  relevance: number;
  category: string;
}

export interface SerpResult {
  position: number;
  prevPosition: number;
  domain: string;
  title: string;
  url: string;
  traffic: number;
  trafficCost: number;
  keywordsTotal: number;
  dt: number;
  pt: number;
  backlinks: number;
  referringDomains: number;
  features: SerpFeature[];
}

function trend(base: number, v = 0.3): number[] {
  return Array.from({ length: 12 }, () => Math.max(10, Math.round(base * (1 + (Math.random() - 0.5) * v))));
}

export const RELEVANCE_THRESHOLD = 0.45;

const BLACKLIST = [/^(geri|eski|çirkin|kötü|sahte|komik)\s/i, /\b(şaka|oyun amacıyla|taklidi)\b/i];

export function isKeywordRelevant(kw: KeywordData): boolean {
  if (kw.relevance < RELEVANCE_THRESHOLD) return false;
  return !BLACKLIST.some(p => p.test(kw.keyword));
}

export const SECTOR_DATA: Record<string, Record<TabType, KeywordData[]>> = {
  "Otomotiv": {
    similar: [
      { keyword: "ikinci el araba", difficulty: 68, searchVolume: 450000, trend: trend(450000), intent: "C", serpFeatures: ["ads", "reviews", "images"], cpc: 2.10, competition: 0.85, relevance: 0.97, category: "ikinci-el" },
      { keyword: "sahibinden satılık araba", difficulty: 65, searchVolume: 201000, trend: trend(201000), intent: "C", serpFeatures: ["ads", "sitelinks"], cpc: 1.60, competition: 0.80, relevance: 0.94, category: "sahibinden" },
      { keyword: "sıfır araba fiyatları 2024", difficulty: 70, searchVolume: 135000, trend: trend(135000), intent: "C", serpFeatures: ["ads"], cpc: 2.30, competition: 0.82, relevance: 0.95, category: "fiyat" },
      { keyword: "akülü araba", difficulty: 40, searchVolume: 135000, trend: trend(135000), intent: "C", serpFeatures: ["ads", "images"], cpc: 1.20, competition: 0.60, relevance: 0.88, category: "akülü" },
      { keyword: "araba fiyatları 2024", difficulty: 72, searchVolume: 90500, trend: trend(90500), intent: "C", serpFeatures: ["ads", "images"], cpc: 1.85, competition: 0.78, relevance: 0.96, category: "fiyat" },
      { keyword: "elektrikli araba türkiye", difficulty: 58, searchVolume: 74000, trend: trend(74000), intent: "C", serpFeatures: ["ads", "images"], cpc: 1.95, competition: 0.70, relevance: 0.91, category: "elektrikli" },
      { keyword: "araba modelleri 2024", difficulty: 55, searchVolume: 60500, trend: trend(60500), intent: "I", serpFeatures: ["images", "reviews"], cpc: 1.20, competition: 0.60, relevance: 0.92, category: "model" },
      { keyword: "ucuz araba kiralama", difficulty: 62, searchVolume: 49500, trend: trend(49500), intent: "C", serpFeatures: ["ads", "local"], cpc: 3.10, competition: 0.75, relevance: 0.87, category: "kiralama" },
      { keyword: "araba sigortası hesaplama", difficulty: 80, searchVolume: 40500, trend: trend(40500), intent: "C", serpFeatures: ["ads", "sitelinks"], cpc: 4.20, competition: 0.92, relevance: 0.85, category: "sigorta" },
      { keyword: "toyota corolla fiyat", difficulty: 65, searchVolume: 33000, trend: trend(33000), intent: "C", serpFeatures: ["ads", "images"], cpc: 2.50, competition: 0.80, relevance: 0.90, category: "model" },
    ],
    related: [
      { keyword: "otomobil haberleri 2024", difficulty: 35, searchVolume: 27000, trend: trend(27000), intent: "I", serpFeatures: ["featured", "images"], cpc: 0.45, competition: 0.30, relevance: 0.82, category: "haber" },
      { keyword: "araba bakım maliyeti", difficulty: 42, searchVolume: 18100, trend: trend(18100), intent: "I", serpFeatures: ["featured", "paa"], cpc: 0.80, competition: 0.40, relevance: 0.85, category: "bakım" },
      { keyword: "oto aksesuar fiyatları", difficulty: 45, searchVolume: 22000, trend: trend(22000), intent: "C", serpFeatures: ["ads", "images"], cpc: 1.10, competition: 0.55, relevance: 0.83, category: "aksesuar" },
      { keyword: "yakıt tasarruf teknikleri", difficulty: 38, searchVolume: 12000, trend: trend(12000), intent: "I", serpFeatures: ["paa", "featured"], cpc: 0.60, competition: 0.35, relevance: 0.78, category: "yakıt" },
      { keyword: "taşıt vergisi hesaplama", difficulty: 50, searchVolume: 33000, trend: trend(33000), intent: "I", serpFeatures: ["featured"], cpc: 0.70, competition: 0.40, relevance: 0.80, category: "vergi" },
    ],
    questions: [
      { keyword: "en iyi ikinci el araba hangisi", difficulty: 30, searchVolume: 8100, trend: trend(8100), intent: "I", serpFeatures: ["featured", "paa"], cpc: 0.90, competition: 0.38, relevance: 0.90, category: "tavsiye" },
      { keyword: "araba nasıl sigortalanır", difficulty: 28, searchVolume: 5400, trend: trend(5400), intent: "I", serpFeatures: ["featured"], cpc: 1.20, competition: 0.42, relevance: 0.86, category: "sigorta" },
      { keyword: "elektrikli araba şarj maliyeti ne kadar", difficulty: 22, searchVolume: 6600, trend: trend(6600), intent: "I", serpFeatures: ["featured", "paa"], cpc: 0.70, competition: 0.28, relevance: 0.91, category: "elektrikli" },
      { keyword: "araba kredisi nasıl alınır", difficulty: 35, searchVolume: 9900, trend: trend(9900), intent: "I", serpFeatures: ["featured", "paa", "ads"], cpc: 2.50, competition: 0.60, relevance: 0.88, category: "finans" },
      { keyword: "ikinci el araba alırken nelere dikkat edilmeli", difficulty: 25, searchVolume: 7200, trend: trend(7200), intent: "I", serpFeatures: ["featured", "paa"], cpc: 0.85, competition: 0.35, relevance: 0.93, category: "tavsiye" },
    ],
    low_volume: [
      { keyword: "1990 model araba değeri", difficulty: 12, searchVolume: 720, trend: trend(720, 0.5), intent: "I", serpFeatures: [], cpc: 0.30, competition: 0.15, relevance: 0.72, category: "klasik" },
      { keyword: "araba kapı kilidi tamiri", difficulty: 18, searchVolume: 1300, trend: trend(1300, 0.4), intent: "I", serpFeatures: ["paa"], cpc: 0.55, competition: 0.22, relevance: 0.78, category: "tamir" },
      { keyword: "araba rot balans fiyatı", difficulty: 15, searchVolume: 2400, trend: trend(2400, 0.3), intent: "C", serpFeatures: ["local"], cpc: 0.65, competition: 0.30, relevance: 0.80, category: "bakım" },
      { keyword: "antika araba koleksiyonu türkiye", difficulty: 20, searchVolume: 880, trend: trend(880, 0.5), intent: "I", serpFeatures: ["images"], cpc: 0.25, competition: 0.18, relevance: 0.70, category: "klasik" },
    ],
  },
  "E-ticaret": {
    similar: [
      { keyword: "online alışveriş siteleri", difficulty: 75, searchVolume: 165000, trend: trend(165000), intent: "N", serpFeatures: ["sitelinks", "ads"], cpc: 1.80, competition: 0.88, relevance: 0.92, category: "platform" },
      { keyword: "indirimli ürünler online", difficulty: 60, searchVolume: 90500, trend: trend(90500), intent: "C", serpFeatures: ["ads", "images"], cpc: 1.40, competition: 0.75, relevance: 0.88, category: "indirim" },
      { keyword: "ücretsiz kargo kampanya", difficulty: 55, searchVolume: 44000, trend: trend(44000), intent: "C", serpFeatures: ["ads"], cpc: 1.10, competition: 0.70, relevance: 0.85, category: "kargo" },
      { keyword: "trendyol indirim kodu", difficulty: 68, searchVolume: 110000, trend: trend(110000), intent: "C", serpFeatures: ["ads", "sitelinks"], cpc: 2.00, competition: 0.82, relevance: 0.90, category: "platform" },
      { keyword: "hızlı teslimat istanbul", difficulty: 48, searchVolume: 22000, trend: trend(22000), intent: "C", serpFeatures: ["ads", "local"], cpc: 1.30, competition: 0.65, relevance: 0.87, category: "kargo" },
      { keyword: "güvenli online ödeme", difficulty: 40, searchVolume: 18000, trend: trend(18000), intent: "I", serpFeatures: ["featured", "paa"], cpc: 1.00, competition: 0.45, relevance: 0.82, category: "güvenlik" },
    ],
    related: [
      { keyword: "ürün iade süreci nasıl işler", difficulty: 35, searchVolume: 14500, trend: trend(14500), intent: "I", serpFeatures: ["featured"], cpc: 0.70, competition: 0.38, relevance: 0.83, category: "iade" },
      { keyword: "müşteri yorumları önemi seo", difficulty: 30, searchVolume: 9800, trend: trend(9800), intent: "I", serpFeatures: ["paa"], cpc: 0.50, competition: 0.30, relevance: 0.80, category: "pazarlama" },
      { keyword: "e-ticaret seo stratejisi", difficulty: 55, searchVolume: 8100, trend: trend(8100), intent: "I", serpFeatures: ["featured"], cpc: 2.20, competition: 0.55, relevance: 0.85, category: "seo" },
    ],
    questions: [
      { keyword: "güvenli alışveriş nasıl yapılır", difficulty: 25, searchVolume: 7200, trend: trend(7200), intent: "I", serpFeatures: ["featured", "paa"], cpc: 0.80, competition: 0.32, relevance: 0.87, category: "güvenlik" },
      { keyword: "en iyi e-ticaret sitesi hangisi", difficulty: 32, searchVolume: 11000, trend: trend(11000), intent: "I", serpFeatures: ["featured"], cpc: 1.20, competition: 0.50, relevance: 0.90, category: "tavsiye" },
    ],
    low_volume: [
      { keyword: "dropshipping başlangıç rehberi", difficulty: 25, searchVolume: 3300, trend: trend(3300, 0.4), intent: "I", serpFeatures: ["paa"], cpc: 1.40, competition: 0.48, relevance: 0.82, category: "dropshipping" },
      { keyword: "niche ürün bulma stratejisi", difficulty: 20, searchVolume: 1100, trend: trend(1100, 0.5), intent: "C", serpFeatures: [], cpc: 0.90, competition: 0.35, relevance: 0.78, category: "niche" },
    ],
  },
  "Hukuk": {
    similar: [
      { keyword: "avukat istanbul", difficulty: 78, searchVolume: 74000, trend: trend(74000), intent: "C", serpFeatures: ["ads", "local", "reviews"], cpc: 8.50, competition: 0.90, relevance: 0.95, category: "avukat" },
      { keyword: "boşanma davası nasıl açılır", difficulty: 65, searchVolume: 49500, trend: trend(49500), intent: "I", serpFeatures: ["featured", "paa", "ads"], cpc: 6.20, competition: 0.85, relevance: 0.92, category: "aile-hukuku" },
      { keyword: "iş davası avukat ücreti", difficulty: 70, searchVolume: 33000, trend: trend(33000), intent: "C", serpFeatures: ["ads", "local"], cpc: 9.80, competition: 0.88, relevance: 0.91, category: "iş-hukuku" },
      { keyword: "miras hukuku danışmanlık", difficulty: 60, searchVolume: 22000, trend: trend(22000), intent: "C", serpFeatures: ["ads", "reviews"], cpc: 7.30, competition: 0.80, relevance: 0.89, category: "miras" },
      { keyword: "ceza avukatı ankara", difficulty: 72, searchVolume: 18100, trend: trend(18100), intent: "C", serpFeatures: ["ads", "local", "reviews"], cpc: 10.50, competition: 0.91, relevance: 0.93, category: "avukat" },
    ],
    related: [
      { keyword: "hukuki danışmanlık ücreti 2024", difficulty: 42, searchVolume: 12100, trend: trend(12100), intent: "I", serpFeatures: ["featured", "paa"], cpc: 3.50, competition: 0.55, relevance: 0.88, category: "ücret" },
      { keyword: "dava süreci ne kadar sürer", difficulty: 35, searchVolume: 8800, trend: trend(8800), intent: "I", serpFeatures: ["featured"], cpc: 2.10, competition: 0.40, relevance: 0.85, category: "süreç" },
      { keyword: "mahkeme masrafları hesaplama", difficulty: 38, searchVolume: 9200, trend: trend(9200), intent: "I", serpFeatures: ["featured"], cpc: 2.80, competition: 0.45, relevance: 0.83, category: "masraf" },
    ],
    questions: [
      { keyword: "avukat tutmadan dava açılır mı", difficulty: 28, searchVolume: 5400, trend: trend(5400), intent: "I", serpFeatures: ["featured", "paa"], cpc: 2.80, competition: 0.38, relevance: 0.90, category: "bilgi" },
      { keyword: "boşanma ne zaman kesinleşir", difficulty: 22, searchVolume: 6700, trend: trend(6700), intent: "I", serpFeatures: ["featured"], cpc: 1.90, competition: 0.30, relevance: 0.88, category: "boşanma" },
      { keyword: "iş tazminatı nasıl hesaplanır", difficulty: 30, searchVolume: 12100, trend: trend(12100), intent: "I", serpFeatures: ["featured", "paa"], cpc: 3.50, competition: 0.50, relevance: 0.92, category: "tazminat" },
    ],
    low_volume: [
      { keyword: "tazminat davası süresi", difficulty: 18, searchVolume: 2100, trend: trend(2100, 0.4), intent: "I", serpFeatures: ["paa"], cpc: 3.20, competition: 0.45, relevance: 0.82, category: "tazminat" },
      { keyword: "velayet davası ipuçları", difficulty: 22, searchVolume: 1600, trend: trend(1600, 0.4), intent: "I", serpFeatures: ["paa"], cpc: 2.80, competition: 0.40, relevance: 0.80, category: "aile-hukuku" },
    ],
  },
  "Sağlık": {
    similar: [
      { keyword: "özel hastane istanbul fiyatları", difficulty: 72, searchVolume: 55000, trend: trend(55000), intent: "C", serpFeatures: ["ads", "local", "reviews"], cpc: 5.80, competition: 0.87, relevance: 0.93, category: "hastane" },
      { keyword: "online doktor randevu al", difficulty: 65, searchVolume: 40500, trend: trend(40500), intent: "C", serpFeatures: ["ads", "sitelinks"], cpc: 4.20, competition: 0.82, relevance: 0.90, category: "randevu" },
      { keyword: "diş beyazlatma fiyatı 2024", difficulty: 60, searchVolume: 33000, trend: trend(33000), intent: "C", serpFeatures: ["ads", "local", "reviews"], cpc: 6.50, competition: 0.84, relevance: 0.92, category: "diş" },
      { keyword: "saç ekimi ankara fiyat", difficulty: 68, searchVolume: 27000, trend: trend(27000), intent: "C", serpFeatures: ["ads", "local", "reviews"], cpc: 12.00, competition: 0.91, relevance: 0.95, category: "estetik" },
      { keyword: "psikolog seans ücreti", difficulty: 55, searchVolume: 22000, trend: trend(22000), intent: "C", serpFeatures: ["ads", "local"], cpc: 4.50, competition: 0.78, relevance: 0.88, category: "psikoloji" },
    ],
    related: [
      { keyword: "sağlıklı beslenme planı haftalık", difficulty: 40, searchVolume: 22000, trend: trend(22000), intent: "I", serpFeatures: ["featured", "images", "paa"], cpc: 0.90, competition: 0.42, relevance: 0.82, category: "beslenme" },
      { keyword: "sigortalı hastane listesi 2024", difficulty: 38, searchVolume: 18100, trend: trend(18100), intent: "I", serpFeatures: ["featured"], cpc: 2.20, competition: 0.50, relevance: 0.86, category: "sigorta" },
    ],
    questions: [
      { keyword: "mri çekimi ne zaman yapılır", difficulty: 25, searchVolume: 8100, trend: trend(8100), intent: "I", serpFeatures: ["featured", "paa"], cpc: 1.50, competition: 0.35, relevance: 0.88, category: "tanı" },
      { keyword: "lazer epilasyon kaç seans sürer", difficulty: 28, searchVolume: 12100, trend: trend(12100), intent: "I", serpFeatures: ["featured", "paa"], cpc: 3.40, competition: 0.55, relevance: 0.90, category: "estetik" },
    ],
    low_volume: [
      { keyword: "probiyotik takviye ne zaman alınır", difficulty: 15, searchVolume: 1600, trend: trend(1600, 0.5), intent: "I", serpFeatures: ["paa"], cpc: 0.80, competition: 0.25, relevance: 0.80, category: "takviye" },
    ],
  },
  "Gayrimenkul": {
    similar: [
      { keyword: "satılık daire istanbul", difficulty: 78, searchVolume: 201000, trend: trend(201000), intent: "C", serpFeatures: ["ads", "images", "local"], cpc: 3.20, competition: 0.88, relevance: 0.97, category: "satış" },
      { keyword: "kiralık daire istanbul", difficulty: 72, searchVolume: 165000, trend: trend(165000), intent: "C", serpFeatures: ["ads", "local"], cpc: 2.80, competition: 0.85, relevance: 0.95, category: "kiralama" },
      { keyword: "konut kredisi hesaplama", difficulty: 65, searchVolume: 74000, trend: trend(74000), intent: "C", serpFeatures: ["ads", "featured"], cpc: 4.10, competition: 0.82, relevance: 0.91, category: "finansman" },
      { keyword: "tapu işlemleri nasıl yapılır", difficulty: 55, searchVolume: 49500, trend: trend(49500), intent: "I", serpFeatures: ["featured", "paa"], cpc: 1.50, competition: 0.65, relevance: 0.87, category: "tapu" },
    ],
    related: [
      { keyword: "emlak vergisi hesaplama 2024", difficulty: 45, searchVolume: 27000, trend: trend(27000), intent: "I", serpFeatures: ["featured"], cpc: 1.10, competition: 0.48, relevance: 0.84, category: "vergi" },
      { keyword: "kentsel dönüşüm hak sahipliği", difficulty: 42, searchVolume: 18100, trend: trend(18100), intent: "I", serpFeatures: ["featured", "paa"], cpc: 1.30, competition: 0.45, relevance: 0.82, category: "kentsel" },
    ],
    questions: [
      { keyword: "daire alırken nelere dikkat edilmeli", difficulty: 30, searchVolume: 9900, trend: trend(9900), intent: "I", serpFeatures: ["featured", "paa"], cpc: 1.40, competition: 0.42, relevance: 0.92, category: "tavsiye" },
      { keyword: "konut kredisi faiz oranı ne kadar", difficulty: 32, searchVolume: 14500, trend: trend(14500), intent: "I", serpFeatures: ["featured", "ads"], cpc: 3.80, competition: 0.70, relevance: 0.89, category: "finans" },
    ],
    low_volume: [
      { keyword: "site içi daire avantajları", difficulty: 18, searchVolume: 1300, trend: trend(1300, 0.5), intent: "I", serpFeatures: ["paa"], cpc: 0.60, competition: 0.22, relevance: 0.78, category: "konut" },
    ],
  },
  "Restoran": {
    similar: [
      { keyword: "istanbul restoran önerileri", difficulty: 55, searchVolume: 49500, trend: trend(49500), intent: "C", serpFeatures: ["local", "reviews", "images"], cpc: 2.20, competition: 0.72, relevance: 0.93, category: "öneri" },
      { keyword: "en iyi kebapçı ankara", difficulty: 48, searchVolume: 27000, trend: trend(27000), intent: "C", serpFeatures: ["local", "reviews"], cpc: 1.80, competition: 0.68, relevance: 0.90, category: "kebap" },
      { keyword: "online yemek sipariş uygulaması", difficulty: 70, searchVolume: 110000, trend: trend(110000), intent: "C", serpFeatures: ["ads", "sitelinks"], cpc: 1.50, competition: 0.80, relevance: 0.92, category: "sipariş" },
      { keyword: "restoran rezervasyon sistemi", difficulty: 52, searchVolume: 14500, trend: trend(14500), intent: "C", serpFeatures: ["ads", "local"], cpc: 3.50, competition: 0.75, relevance: 0.88, category: "rezervasyon" },
    ],
    related: [
      { keyword: "catering hizmeti fiyatları", difficulty: 42, searchVolume: 9900, trend: trend(9900), intent: "C", serpFeatures: ["ads", "local"], cpc: 2.80, competition: 0.60, relevance: 0.85, category: "catering" },
      { keyword: "glutensiz menü seçenekleri", difficulty: 30, searchVolume: 6600, trend: trend(6600), intent: "I", serpFeatures: ["paa"], cpc: 0.90, competition: 0.35, relevance: 0.82, category: "diyet" },
    ],
    questions: [
      { keyword: "restoran nasıl açılır maliyeti", difficulty: 28, searchVolume: 12100, trend: trend(12100), intent: "I", serpFeatures: ["featured", "paa"], cpc: 1.20, competition: 0.38, relevance: 0.87, category: "girişim" },
      { keyword: "yemek fiyatları neden arttı", difficulty: 22, searchVolume: 8800, trend: trend(8800), intent: "I", serpFeatures: ["featured", "paa"], cpc: 0.50, competition: 0.25, relevance: 0.84, category: "ekonomi" },
    ],
    low_volume: [
      { keyword: "menü tasarımı nasıl yapılır", difficulty: 18, searchVolume: 1900, trend: trend(1900, 0.4), intent: "I", serpFeatures: ["paa"], cpc: 0.70, competition: 0.28, relevance: 0.80, category: "tasarım" },
    ],
  },
};

export const SERP_RESULTS: Record<string, SerpResult[]> = {
  "Otomotiv": [
    { position: 1, prevPosition: 1, domain: "sahibinden.com", title: "2.El Arabalar ve Satılık Sıfır Km Otomobil Fiyatları", url: "sahibinden.com/kategori/otomobil", traffic: 37400, trafficCost: 1400, keywordsTotal: 1800, dt: 89, pt: 27, backlinks: 282, referringDomains: 242, features: ["reviews", "sitelinks"] },
    { position: 2, prevPosition: 3, domain: "arabam.com", title: "İkinci El Araba Fiyatları ve Modelleri", url: "arabam.com/ikinci-el/otomobil", traffic: 32900, trafficCost: 2100, keywordsTotal: 1900, dt: 75, pt: 15, backlinks: 7, referringDomains: 0, features: ["reviews"] },
    { position: 3, prevPosition: 2, domain: "otoaksesuar.com", title: "Türkiye'nin En Büyük Oto Aksesuar Marketi", url: "otoaksesuar.com/anasayfa", traffic: 18200, trafficCost: 890, keywordsTotal: 1200, dt: 62, pt: 18, backlinks: 145, referringDomains: 98, features: ["images", "ads"] },
    { position: 4, prevPosition: 5, domain: "eniyiaraba.net", title: "2024 Araba Modelleri Karşılaştırma ve İnceleme", url: "eniyiaraba.net/modeller", traffic: 14500, trafficCost: 650, keywordsTotal: 920, dt: 55, pt: 12, backlinks: 89, referringDomains: 64, features: ["reviews", "images"] },
    { position: 5, prevPosition: 4, domain: "arabahaber.com", title: "Otomotiv Haberleri, Test ve Fiyat Listesi", url: "arabahaber.com/haberler", traffic: 9800, trafficCost: 420, keywordsTotal: 780, dt: 48, pt: 9, backlinks: 55, referringDomains: 40, features: ["images"] },
    { position: 6, prevPosition: 7, domain: "garaj.com", title: "Garaj - İkinci El Araç İlanları", url: "garaj.com/ilanlar", traffic: 7200, trafficCost: 310, keywordsTotal: 640, dt: 42, pt: 8, backlinks: 32, referringDomains: 22, features: ["ads"] },
  ],
  "Hukuk": [
    { position: 1, prevPosition: 1, domain: "hukukrehberi.org", title: "Türkiye Hukuk Rehberi - Avukat Bul", url: "hukukrehberi.org", traffic: 12400, trafficCost: 8800, keywordsTotal: 680, dt: 72, pt: 22, backlinks: 195, referringDomains: 142, features: ["reviews", "sitelinks"] },
    { position: 2, prevPosition: 2, domain: "avukataraniyorum.com", title: "Online Avukat Danışmanlık", url: "avukataraniyorum.com", traffic: 9800, trafficCost: 7200, keywordsTotal: 520, dt: 65, pt: 18, backlinks: 88, referringDomains: 62, features: ["reviews", "ads"] },
    { position: 3, prevPosition: 4, domain: "lexpera.com.tr", title: "Hukuki Mevzuat ve İçtihat Veritabanı", url: "lexpera.com.tr/anasayfa", traffic: 8100, trafficCost: 5400, keywordsTotal: 890, dt: 80, pt: 25, backlinks: 320, referringDomains: 240, features: ["featured"] },
  ],
  "default": [
    { position: 1, prevPosition: 1, domain: "example.com", title: "Sector Leader - Top Results", url: "example.com/top", traffic: 25000, trafficCost: 3200, keywordsTotal: 1200, dt: 78, pt: 22, backlinks: 210, referringDomains: 165, features: ["reviews", "sitelinks"] },
    { position: 2, prevPosition: 3, domain: "sectorsite.com", title: "Best Products and Services", url: "sectorsite.com/products", traffic: 18000, trafficCost: 2100, keywordsTotal: 890, dt: 65, pt: 18, backlinks: 142, referringDomains: 98, features: ["reviews"] },
    { position: 3, prevPosition: 2, domain: "topbrand.com.tr", title: "Türkiye'nin En İyi Platformu", url: "topbrand.com.tr", traffic: 12400, trafficCost: 1500, keywordsTotal: 740, dt: 58, pt: 14, backlinks: 98, referringDomains: 72, features: ["images"] },
  ],
};

export const SECTORS = Object.keys(SECTOR_DATA);

export function resolveSector(input: string): string {
  const normalized = input.trim().toLowerCase();
  const direct = SECTORS.find(s => s.toLowerCase() === normalized);
  if (direct) return direct;
  const partial = SECTORS.find(s => s.toLowerCase().includes(normalized) || normalized.includes(s.toLowerCase()));
  if (partial) return partial;
  return "Otomotiv";
}

export function getKeywords(sector: string, tab: TabType, query?: string): KeywordData[] {
  const data = SECTOR_DATA[sector]?.[tab] ?? [];
  let filtered = data.filter(isKeywordRelevant);
  if (query) filtered = filtered.filter(k => k.keyword.toLowerCase().includes(query.toLowerCase()));
  return filtered;
}

export function getSerpResults(sector: string): SerpResult[] {
  return SERP_RESULTS[sector] ?? SERP_RESULTS["default"];
}

export function buildTree(
  keywords: KeywordData[],
  sortBy: "count" | "volume"
): Array<{ category: string; keywords: KeywordData[]; totalVolume: number }> {
  const map: Record<string, KeywordData[]> = {};
  for (const kw of keywords) {
    if (!map[kw.category]) map[kw.category] = [];
    map[kw.category].push(kw);
  }
  const entries = Object.entries(map).map(([category, kws]) => ({
    category,
    keywords: kws.sort((a, b) => b.searchVolume - a.searchVolume),
    totalVolume: kws.reduce((s, k) => s + k.searchVolume, 0),
  }));
  return entries.sort((a, b) =>
    sortBy === "volume" ? b.totalVolume - a.totalVolume : b.keywords.length - a.keywords.length
  );
}
