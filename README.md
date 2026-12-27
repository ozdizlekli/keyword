<p align="center">
  <img src="docs/banner.svg" alt="Keyword Araştırma Aracı" width="100%" />
</p>

<p align="center">
  <b>Bir kök kelime girin; gerçek arama verisiyle kelimeler gelsin, gruplansın ve puanlansın.</b>
</p>

<p align="center">
  <img src="https://skillicons.dev/icons?i=react,ts,vite,tailwind,express&theme=light" alt="React, TypeScript, Vite, Tailwind, Express" />
</p>

> ℹ️ Hacim, CPC ve zorluk verisi **DataForSEO Labs** API’sinden alınır. SERP görünümü hâlâ örnek veridir.

## 💡 Projenin Amacı

İnsanlar bir ürünü ya da hizmeti Google’da hangi kelimelerle arıyor? Bu araç, **SEO** (organik arama) ve **SEM** (arama reklamcılığı) çalışmalarında bu soruyu tahminle değil veriyle yanıtlamak için geliştirildi.

## 🎁 Kullanıcıya Ne Sağlar?

| Soru | Araçtaki yanıtı |
|---|---|
| 🔎 Ne aranıyor? | Kök kelimeden yola çıkan anahtar kelime fikirleri |
| 📈 Ne kadar aranıyor? | Aylık arama hacmi ve trend grafiği |
| 🧗 Sıralanmak ne kadar zor? | Kelime zorluğu puanı |
| 💰 Reklamı kaça gelir? | Tıklama başı maliyet (CPC) ve reklam rekabeti |
| 🎯 Arayan ne istiyor? | Bilgi, ticari, işlem ve gezinme niyeti |
| 🗂️ Nereden başlamalı? | Gruplar, fırsat skoru ve CSV’ye aktarılabilen kelime listesi |

**Kimler için?** İçerik üreticileri, SEO ve dijital pazarlama ekipleri, web sitesine organik trafik çekmek isteyen işletmeler.

**Örnek kullanım:** Elektrikli araç alanında bir site için “elektrikli araç” aratılır; arama hacmi yüksek, zorluğu düşük kelimeler seçilir, listeye eklenir ve içerik planına dönüştürülür.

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
