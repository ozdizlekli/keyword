// src/services/api.ts
import { KeywordData, TabType } from "../data/mockKeywords";

// Backend'imize göndereceğimiz isteğin yapısı
interface FetchKeywordParams {
  sector: string;
  token: string;
}

export async function fetchRealKeywords(params: FetchKeywordParams): Promise<Record<TabType, KeywordData[]>> {
  try {
    // Burada kendi backend endpoint'imize istek atıyoruz. 
    // (Örn: Supabase Edge Function veya yerel Express sunucusu)
    const response = await fetch("https://api.senin-backend.com/v1/keywords", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        // Developer token'ı Authorization header'ı ile backend'e güvenle iletiyoruz
        "Authorization": `Bearer ${params.token}` 
      },
      body: JSON.stringify({ sector: params.sector }),
    });

    if (!response.ok) {
      throw new Error(`API Hatası: ${response.statusText}`);
    }

    // Backend'in Google Ads API'den alıp bizim formatımıza (KeywordData) 
    // çevirdiği veriyi JSON olarak dönüyoruz.
    const data = await response.json();
    return data;
    
  } catch (error) {
    console.error("Kelime analizi sırasında hata oluştu:", error);
    throw error; // Hatayı App.tsx'te yakalayıp UI'da göstermek için fırlatıyoruz
  }
}