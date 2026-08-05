// src/services/dataforseoTypes.ts
//
// DataForSEO Labs "Keyword Ideas" endpoint'inin (v3/dataforseo_labs/google/keyword_ideas/live)
// döndürdüğü item şeklini birebir yansıtır. Kaynak: DataForSEO Labs API dokümantasyonu.
// Backend proxy'miz bu şekli değiştirmeden bize iletmeli (credentials backend'de kalır,
// DataForSEO Basic Auth login/password'ü asla frontend'e sızdırılmaz).

export type DataForSeoIntent = "informational" | "navigational" | "commercial" | "transactional";

export interface DataForSeoMonthlySearch {
  year: number;
  month: number;
  search_volume: number;
}

export interface DataForSeoKeywordInfo {
  search_volume: number | null;
  cpc: number | null;
  competition: number | null; // 0.0 - 1.0
  monthly_searches?: DataForSeoMonthlySearch[];
}

export interface DataForSeoKeywordProperties {
  keyword_difficulty: number | null; // 0-100
}

export interface DataForSeoSearchIntentInfo {
  main_intent: DataForSeoIntent | null;
}

export interface DataForSeoKeywordItem {
  keyword: string;
  keyword_info: DataForSeoKeywordInfo | null;
  keyword_properties: DataForSeoKeywordProperties | null;
  search_intent_info: DataForSeoSearchIntentInfo | null;
}

// Türkiye varsayılanları (DataForSEO location/language kodları)
export const DATAFORSEO_LOCATION_CODE_TR = 2792;
export const DATAFORSEO_LANGUAGE_CODE_TR = "tr";