// server/index.ts
//
// Tek işi var: frontend'den seed keyword'ü al, DataForSEO Labs "Keyword Ideas"
// endpoint'ine Basic Auth ile server-side istek at, ham `items[]` dizisini
// frontend'e geri döndür. DataForSEO login/password burada kalır, tarayıcıya
// asla gitmez. Skorlama/filtreleme mantığı burada YOK — o iş frontend'deki
// keywordScoring.ts / keywordBucketing.ts içinde, saf matematikle yapılıyor.

import "dotenv/config"; // server/.env dosyasını process.env'e yükler — tsx bunu otomatik yapmaz
import express from "express";
import cors from "cors";

const app = express();
app.use(cors());
app.use(express.json());

const PORT = process.env.PORT ?? 8787;
const DATAFORSEO_LOGIN = process.env.DATAFORSEO_LOGIN;
const DATAFORSEO_PASSWORD = process.env.DATAFORSEO_PASSWORD;
// Bu backend'e erişimi kısıtlamak için basit bir paylaşımlı token (frontend'deki
// apiToken state'i buraya Authorization: Bearer <token> olarak gelir).
const ALLOWED_APP_TOKEN = process.env.APP_TOKEN;

if (!DATAFORSEO_LOGIN || !DATAFORSEO_PASSWORD) {
  console.error("HATA: DATAFORSEO_LOGIN ve DATAFORSEO_PASSWORD ortam değişkenleri zorunlu.");
  process.exit(1);
}

const DATAFORSEO_AUTH = Buffer.from(`${DATAFORSEO_LOGIN}:${DATAFORSEO_PASSWORD}`).toString("base64");
const DATAFORSEO_URL = "https://api.dataforseo.com/v3/dataforseo_labs/google/keyword_ideas/live";

interface KeywordIdeasBody {
  keyword: string;
  location_code?: number;
  language_code?: string;
  limit?: number;
}

app.post("/v1/keyword-ideas", async (req, res) => {
  // 1. App-level yetkilendirme (frontend'in kendi tokenı)
  const authHeader = req.headers.authorization ?? "";
  const bearer = authHeader.replace(/^Bearer\s+/i, "");
  if (ALLOWED_APP_TOKEN && bearer !== ALLOWED_APP_TOKEN) {
    return res.status(401).json({ error: "Yetkisiz istek." });
  }

  const { keyword, location_code, language_code, limit } = req.body as KeywordIdeasBody;
  if (!keyword || typeof keyword !== "string") {
    return res.status(400).json({ error: "'keyword' alanı zorunlu ve string olmalı." });
  }

  try {
    // 2. DataForSEO'ya server-side istek
    const dfsResponse = await fetch(DATAFORSEO_URL, {
      method: "POST",
      headers: {
        Authorization: `Basic ${DATAFORSEO_AUTH}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify([
        {
          keywords: [keyword],
          location_code: location_code ?? 2792, // Türkiye
          language_code: language_code ?? "tr",
          limit: Math.min(limit ?? 700, 1000),
        },
      ]),
    });

    if (!dfsResponse.ok) {
      const text = await dfsResponse.text();
      console.error("DataForSEO hata:", dfsResponse.status, text);
      return res.status(502).json({ error: "DataForSEO isteği başarısız oldu." });
    }

    interface DataForSeoEnvelope {
      tasks?: Array<{
        status_code?: number;
        status_message?: string;
        result?: Array<{ items?: unknown[] }>;
      }>;
    }
    const payload = (await dfsResponse.json()) as DataForSeoEnvelope;

    // DataForSEO yanıt zarfı: { tasks: [ { result: [ { items: [...] } ] } ] }
    const items = payload?.tasks?.[0]?.result?.[0]?.items ?? [];

    if (payload?.tasks?.[0]?.status_code && payload.tasks[0].status_code !== 20000) {
      console.error("DataForSEO task hatası:", payload.tasks[0].status_message);
      return res.status(502).json({ error: payload.tasks[0].status_message ?? "DataForSEO task hatası." });
    }

    // 3. Ham item listesini olduğu gibi frontend'e ilet (normalize/skor işi orada)
    return res.json({ items });
  } catch (error) {
    console.error("Beklenmeyen hata:", error);
    return res.status(500).json({ error: "Sunucu hatası." });
  }
});

app.get("/health", (_req, res) => res.json({ ok: true }));

app.listen(PORT, () => {
  console.log(`Keyword backend proxy ${PORT} portunda çalışıyor.`);
});