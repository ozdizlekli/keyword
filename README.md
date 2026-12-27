<p align="center">
  <img src="docs/banner.svg" alt="Keyword Araştırma Aracı" width="100%" />
</p>

<p align="center">
  <b>Bir kök kelime girin; gerçek arama verisiyle kelimeler gelsin, gruplansın ve puanlansın.</b>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/React-19-0f172a?style=flat-square&logo=react&logoColor=61DAFB" alt="React" />
  <img src="https://img.shields.io/badge/TypeScript-5-0f172a?style=flat-square&logo=typescript&logoColor=3178C6" alt="TypeScript" />
  <img src="https://img.shields.io/badge/Vite-8-0f172a?style=flat-square&logo=vite&logoColor=646CFF" alt="Vite" />
  <img src="https://img.shields.io/badge/Tailwind-4-0f172a?style=flat-square&logo=tailwindcss&logoColor=06B6D4" alt="Tailwind" />
  <img src="https://img.shields.io/badge/Express-4-0f172a?style=flat-square&logo=express&logoColor=white" alt="Express" />
</p>

> ℹ️ Hacim, CPC ve zorluk verisi **DataForSEO Labs** API’sinden alınır. SERP görünümü hâlâ örnek veridir.

## ✨ Özellikler

- 🔎 Kök kelime için Türkiye/Türkçe anahtar kelime fikirlerini getirir.
- 🗂️ Kelimeleri dört sekmeye ayırır: benzer, ilişkili, soru, düşük hacimli.
- 🎯 Fırsat skoru hesaplar ve istenmeyen kelimeleri eler.
- 📥 Seçilen kelimeleri CSV olarak indirir.

## 🖼️ Ekranlar

### 📊 Genel Bakış

<p align="center"><img src="docs/screenshots/genel-bakis.png" alt="Genel bakış paneli" width="90%" /></p>

### 🔤 Kelime Önerileri

<p align="center"><img src="docs/screenshots/benzer.png" alt="Benzer kelimeler ve seçim" width="100%" /></p>

<p align="center"><img src="docs/screenshots/iliskili.png" alt="İlişkili kelimeler" width="100%" /></p>

<p align="center"><b>Hazır sektör seçimi ve kelime grupları</b></p>
<p align="center"><img src="docs/screenshots/sektor.png" alt="Hukuk sektörü kelime önerileri" width="100%" /></p>

### 📋 Keyword Manager

<p align="center"><img src="docs/screenshots/yonetici.png" alt="Keyword Manager ve CSV dışa aktarma" width="100%" /></p>

### 🧪 SERP Görünümü (tasarım taslağı)

Bu ekrandaki siteler ve sayılar **örnek veridir**; canlı veriye henüz bağlı değildir.

<p align="center"><img src="docs/screenshots/serp.png" alt="SERP görünümü taslağı" width="100%" /></p>

## ⚙️ Nasıl Çalışır?

```mermaid
flowchart LR
    A([🔤 Kök kelime]) --> B[Express proxy]
    B <--> G{{DataForSEO API}}
    B --> C[Gruplama]
    C --> D[Fırsat skoru]
    D --> E([📊 Tablo ve CSV])
```

**Fırsat skoru:** hacim %40 · kolaylık %45 · CPC %15. 50 ve üzeri alan kelimeler listelenir.

## 🚀 Kurulum

Node.js 22 önerilir.

```bash
git clone https://github.com/ozdizlekli/keyword.git
cd keyword

# 1. terminal: backend
cp server/.env.example server/.env   # DataForSEO bilgilerinizi girin
cd server && npm install && npm start

# 2. terminal: arayüz (ana klasörde)
npm install && npm run dev
```

Arayüz `http://localhost:3000` adresinde açılır.
