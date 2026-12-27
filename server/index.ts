// server/index.ts
import "dotenv/config";
import express from "express";
import cors from "cors";

const app = express();
app.use(cors());
app.use(express.json());

const PORT = process.env.PORT ?? 8787;
const ALLOWED_APP_TOKEN = process.env.APP_TOKEN;

const DFS_BASE = process.env.DATAFORSEO_BASE ?? "https://api.dataforseo.com";
const DFS_LOGIN = process.env.DATAFORSEO_LOGIN;
const DFS_PASSWORD = process.env.DATAFORSEO_PASSWORD;

// DataForSEO Labs "Keyword Ideas": gerçek arama hacmi, CPC ve zorluk verisi
app.post("/v1/keyword-ideas", async (req, res) => {
  const bearer = (req.headers.authorization ?? "").replace(/^Bearer\s+/i, "");
  if (ALLOWED_APP_TOKEN && bearer !== ALLOWED_APP_TOKEN) {
    return res.status(401).json({ error: "Yetkisiz istek. APP_TOKEN hatalı." });
  }

  const { keyword } = req.body;
  if (!keyword || typeof keyword !== "string") {
    return res.status(400).json({ error: "'keyword' alanı zorunlu ve string olmalı." });
  }
  if (!DFS_LOGIN || !DFS_PASSWORD) {
    console.error("server/.env içinde DATAFORSEO_LOGIN ve DATAFORSEO_PASSWORD eksik.");
    return res.status(500).json({ error: "DataForSEO bilgileri eksik." });
  }

  try {
    const response = await fetch(`${DFS_BASE}/v3/dataforseo_labs/google/keyword_ideas/live`, {
      method: "POST",
      headers: {
        Authorization: "Basic " + Buffer.from(`${DFS_LOGIN}:${DFS_PASSWORD}`).toString("base64"),
        "Content-Type": "application/json",
      },
      // limit, her aramanın maliyetini düşük tutmak için 100
      body: JSON.stringify([{ keywords: [keyword.toLocaleLowerCase("tr")], location_code: 2792, language_code: "tr", limit: 100 }]),
    });
    const data: any = await response.json();
    const task = data.tasks?.[0];
    if (!response.ok || task?.status_code !== 20000) {
      console.error("DataForSEO hatası:", task?.status_message ?? data.status_message);
      return res.status(502).json({ error: "DataForSEO isteği başarısız." });
    }
    return res.json({ items: task.result?.[0]?.items ?? [] });
  } catch (error) {
    console.error("Beklenmeyen hata:", error);
    return res.status(500).json({ error: "Sunucu hatası." });
  }
});

app.listen(PORT, () => {
  console.log(`Keyword backend proxy ${PORT} portunda çalışıyor (DataForSEO).`);
});