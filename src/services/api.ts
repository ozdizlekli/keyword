// src/services/api.ts
//
// Mimari not: DataForSEO Basic Auth (login:password) kimlik bilgileri ASLA
// frontend bundle'ına konmaz. Bu yüzden frontend kendi backend'imize (Supabase
// Edge Function / Express) istek atar; DataForSEO çağrısı sunucu tarafında yapılır.
// Backend, DataForSEO Labs "Keyword Ideas" endpoint'inin ham `items[]` dizisini
// (DataForSeoKeywordItem[]) olduğu gibi bize geri döner — dönüşüm/skorlama işini
// burada (frontend'de) tamamen matematiksel olarak, LLM kullanmadan yapıyoruz.

import type { KeywordData, TabType } from "../data/mockKeywords";
import { analyzeAndFilterKeywords, toKeywordDataList, type KeywordMetrics } from "./keywordScoring";
import { bucketizeKeywords } from "./keywordBucketing";
import {
  DATAFORSEO_LANGUAGE_CODE_TR,
  DATAFORSEO_LOCATION_CODE_TR,
  type DataForSeoKeywordItem,
} from "./dataforseoTypes";

interface FetchKeywordParams {
  sector: string;
  seedKeyword?: string; // verilmezse sector kök kelime olarak kullanılır
  token: string;
}

const BACKEND_ENDPOINT = import.meta.env.VITE_KEYWORD_BACKEND_URL ?? "https://api.senin-backend.com/v1/keyword-ideas";

/**
 * Backend proxy'den DataForSEO Labs "Keyword Ideas" ham sonuçlarını çeker.
 */
async function fetchRawKeywordIdeas(seedKeyword: string, token: string): Promise<DataForSeoKeywordItem[]> {
  const response = await fetch(BACKEND_ENDPOINT, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      keyword: seedKeyword,
      location_code: DATAFORSEO_LOCATION_CODE_TR,
      language_code: DATAFORSEO_LANGUAGE_CODE_TR,
      limit: 700,
    }),
  });

  if (!response.ok) {
    throw new Error(`API Hatası: ${response.status} ${response.statusText}`);
  }

  const data = await response.json();
  return (data.items ?? data) as DataForSeoKeywordItem[];
}

/**
 * DataForSEO'nun ham item şeklini bizim provider-agnostic KeywordMetrics tipine çevirir.
 * Eksik/null gelen alanlar (bazı düşük hacimli kelimelerde DataForSEO cpc/competition
 * döndürmeyebilir) güvenli varsayılanlarla (0) doldurulur ki skorlama fonksiyonu patlamasın.
 */
function normalizeDataForSeoItem(item: DataForSeoKeywordItem): KeywordMetrics {
  const info = item.keyword_info;
  const props = item.keyword_properties;
  const intentMap = { informational: "I", navigational: "N", commercial: "C", transactional: "T" } as const;
  const mainIntent = item.search_intent_info?.main_intent;

  const monthly = info?.monthly_searches;
  const trend = monthly && monthly.length > 0 ? monthly.map((m) => m.search_volume) : undefined;

  return {
    keyword: item.keyword,
    searchVolume: info?.search_volume ?? 0,
    difficulty: props?.keyword_difficulty ?? 50, // veri yoksa nötr/orta zorluk varsay
    cpc: info?.cpc ?? 0,
    competition: info?.competition ?? 0,
    intent: mainIntent ? intentMap[mainIntent] : undefined,
    trend,
  };
}

/**
 * Ana giriş noktası: seed kelimeyi alır, DataForSEO'dan ham veriyi çeker,
 * sekmelere (similar/related/questions/low_volume) dağıtır, her sekmeyi
 * matematiksel skorlama motorundan geçirir ve UI'ın doğrudan kullanabileceği
 * KeywordData listeleri olarak döner. App.tsx tarafında `as any` gerektirmez.
 */
export async function fetchRealKeywords(params: FetchKeywordParams): Promise<Record<TabType, KeywordData[]>> {
  const seed = params.seedKeyword?.trim() || params.sector;

  try {
    const rawItems = await fetchRawKeywordIdeas(seed, params.token);
    const metrics = rawItems.map(normalizeDataForSeoItem);
    const buckets = bucketizeKeywords(metrics, seed);

    const result = {} as Record<TabType, KeywordData[]>;
    (Object.keys(buckets) as TabType[]).forEach((tab) => {
      const analyzed = analyzeAndFilterKeywords(buckets[tab], seed);
      result[tab] = toKeywordDataList(analyzed, params.sector, tab);
    });

    return result;
  } catch (error) {
    console.error("Kelime analizi sırasında hata oluştu:", error);
    throw error; // Hatayı App.tsx'te yakalayıp UI'da göstermek için fırlatıyoruz
  }
}