import { useState, useMemo, useCallback, useEffect } from "react";
import {
  SECTORS, getKeywords, getSerpResults, buildTree, resolveSector,
  type KeywordData, type TabType, type SearchIntent, type SerpFeature, type SerpResult,
} from "./data/mockKeywords";
import { fetchRealKeywords } from "./services/api";

// Verileri CSV formatında indirmemizi sağlayan yardımcı fonksiyon
function exportToCSV(data: any[], filename: string) {
  if (!data || data.length === 0) {
    alert("Dışa aktarılacak veri bulunamadı!");
    return;
  }

  // Sütun başlıklarını al (objenin key'leri)
  const headers = Object.keys(data[0]).join(",");
  
  // Satır verilerini virgülle ayırarak birleştir
  const rows = data.map(row => 
    Object.values(row)
      .map(val => `"${String(val).replace(/"/g, '""')}"`) // Excel'de bozulmaması için tırnakları ayarla
      .join(",")
  );

  const csvContent = [headers, ...rows].join("\n");
  const blob = new Blob(["\uFEFF" + csvContent], { type: "text/csv;charset=utf-8;" }); // \uFEFF Türkçe karakter sorunu için
  
  // Tarayıcıda indirme işlemini tetikle
  const link = document.createElement("a");
  const url = URL.createObjectURL(blob);
  link.setAttribute("href", url);
  link.setAttribute("download", filename);
  link.style.visibility = "hidden";
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

// ─── Types ────────────────────────────────────────────────────────────────────
type View = "overview" | "suggestions" | "serp";

// ─── Small helpers ────────────────────────────────────────────────────────────
function fmtVol(n: number) {
  if (n >= 1000000) return (n / 1000000).toFixed(1) + "M";
  if (n >= 1000) return (n / 1000).toFixed(n >= 10000 ? 0 : 1) + "K";
  return String(n);
}
function fmtMoney(n: number) {
  if (n >= 1000) return "$" + (n / 1000).toFixed(1) + "K";
  return "$" + n.toFixed(0);
}

// ─── Icons ────────────────────────────────────────────────────────────────────
const Ico = {
  search: () => <svg width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/></svg>,
  chevron: ({ open }: { open: boolean }) => <svg width="13" height="13" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24" style={{ transform: open ? "rotate(90deg)" : "rotate(0)", transition: "transform .2s" }}><path d="m9 18 6-6-6-6"/></svg>,
  star: ({ on }: { on: boolean }) => <svg width="13" height="13" fill={on ? "#F5B800" : "none"} stroke={on ? "#F5B800" : "#9ca3af"} strokeWidth="2" viewBox="0 0 24 24"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>,
  download: () => <svg width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>,
  plus: () => <svg width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>,
  api: () => <svg width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24"><rect x="2" y="3" width="20" height="14" rx="2"/><line x1="8" y1="21" x2="16" y2="21"/><line x1="12" y1="17" x2="12" y2="21"/></svg>,
  trash: () => <svg width="13" height="13" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>,
  ext: () => <svg width="12" height="12" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg>,
};

// ─── Difficulty circle ────────────────────────────────────────────────────────
function DiffBadge({ score }: { score: number }) {
  const c = score >= 70 ? "#ef4444" : score >= 45 ? "#f97316" : score >= 25 ? "#eab308" : "#22c55e";
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
      <div style={{
        width: 34, height: 34, borderRadius: "50%", border: `2.5px solid ${c}`,
        display: "flex", alignItems: "center", justifyContent: "center",
        fontSize: 11, fontWeight: 700, color: c, fontFamily: "'DM Mono', monospace", flexShrink: 0
      }}>{score}</div>
    </div>
  );
}

// ─── Sparkline ────────────────────────────────────────────────────────────────
function Spark({ data }: { data: number[] }) {
  const max = Math.max(...data), min = Math.min(...data), r = max - min || 1;
  const W = 60, H = 22, step = W / (data.length - 1);
  const pts = data.map((v, i) => `${i * step},${H - ((v - min) / r) * H}`).join(" ");
  return (
    <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ overflow: "visible" }}>
      <polyline points={pts} fill="none" stroke="#0F1F4B" strokeWidth="1.5" strokeLinejoin="round" strokeLinecap="round" opacity="0.6"/>
      <circle cx={(data.length - 1) * step} cy={H - ((data[data.length - 1] - min) / r) * H} r="2.5" fill="#F5B800"/>
    </svg>
  );
}

// ─── Intent badge ─────────────────────────────────────────────────────────────
const INTENT_CFG: Record<SearchIntent, { label: string; bg: string; color: string }> = {
  I: { label: "Bilgi", bg: "#eff6ff", color: "#2563eb" },
  N: { label: "Navi.", bg: "#f5f3ff", color: "#7c3aed" },
  C: { label: "Ticari", bg: "#fefce8", color: "#ca8a04" },
  T: { label: "İşlem", bg: "#f0fdf4", color: "#16a34a" },
  L: { label: "Yerel", bg: "#fff7ed", color: "#ea580c" },
};
function IntentBadge({ intent }: { intent: SearchIntent }) {
  const c = INTENT_CFG[intent];
  return <span style={{ padding: "2px 7px", borderRadius: 4, fontSize: 11, fontWeight: 600, background: c.bg, color: c.color }}>{c.label}</span>;
}

// ─── SERP feature icons ───────────────────────────────────────────────────────
const SF_LABEL: Record<SerpFeature, string> = {
  video: "▶", images: "🖼", reviews: "★", paa: "❓", local: "📍", sitelinks: "🔗", featured: "✦", ads: "Ⓐ"
};
const SF_NAME: Record<SerpFeature, string> = {
  video: "Video", images: "Görseller", reviews: "Yorumlar", paa: "İnsanlar Soruyor",
  local: "Yerel Paket", sitelinks: "Sitelinks", featured: "Öne Çıkan", ads: "Reklamlar"
};

// ─── Bar chart (SVG) ─────────────────────────────────────────────────────────
function BarChart({ items }: { items: { label: string; value: number; color?: string }[] }) {
  const max = Math.max(...items.map(i => i.value)) || 1;
  return (
    <div style={{ display: "flex", alignItems: "flex-end", gap: 10, height: 120, padding: "0 8px" }}>
      {items.map((item, i) => {
        const h = Math.max(4, (item.value / max) * 100);
        return (
          <div key={i} style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", gap: 4 }}>
            <span style={{ fontSize: 10, color: "#6b7280", fontFamily: "'DM Mono', monospace" }}>{fmtVol(item.value)}</span>
            <div style={{ width: "100%", height: h, background: item.color || "#F5B800", borderRadius: "3px 3px 0 0", transition: "height .4s ease" }} />
            <span style={{ fontSize: 10, color: "#374151", textAlign: "center", lineHeight: 1.2, maxWidth: 60, wordBreak: "break-word" }}>{item.label}</span>
          </div>
        );
      })}
    </div>
  );
}

// ─── Horizontal bar chart ─────────────────────────────────────────────────────
function HorizBars({ items }: { items: { label: string; value: number; sub?: string; color?: string }[] }) {
  const max = Math.max(...items.map(i => i.value)) || 1;
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      {items.map((item, i) => (
        <div key={i}>
          <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 3 }}>
            <span style={{ fontSize: 12, color: "#374151", fontWeight: 500 }}>{item.label}</span>
            <span style={{ fontSize: 11, color: "#6b7280", fontFamily: "'DM Mono', monospace" }}>{item.sub ?? fmtVol(item.value)}</span>
          </div>
          <div style={{ height: 6, background: "#f3f4f6", borderRadius: 3, overflow: "hidden" }}>
            <div style={{ width: `${(item.value / max) * 100}%`, height: "100%", background: item.color || "#0F1F4B", borderRadius: 3, transition: "width .5s ease" }} />
          </div>
        </div>
      ))}
    </div>
  );
}

// ─── Donut chart (ratio) ──────────────────────────────────────────────────────
function RatioBars({ items }: { items: { label: string; value: number; color: string }[] }) {
  const total = items.reduce((s, i) => s + i.value, 0) || 1;
  return (
    <div>
      <div style={{ display: "flex", height: 16, borderRadius: 8, overflow: "hidden", marginBottom: 10 }}>
        {items.map((item, i) => (
          <div key={i} style={{ width: `${(item.value / total) * 100}%`, background: item.color, transition: "width .5s ease" }} />
        ))}
      </div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: "6px 14px" }}>
        {items.map((item, i) => (
          <div key={i} style={{ display: "flex", alignItems: "center", gap: 5 }}>
            <div style={{ width: 8, height: 8, borderRadius: "50%", background: item.color, flexShrink: 0 }} />
            <span style={{ fontSize: 11, color: "#6b7280" }}>{item.label}</span>
            <span style={{ fontSize: 11, fontFamily: "'DM Mono', monospace", fontWeight: 600, color: "#374151" }}>{Math.round((item.value / total) * 100)}%</span>
          </div>
        ))}
      </div>
    </div>
  );
}

// ─── Section card ─────────────────────────────────────────────────────────────
function Card({ children, style }: { children: React.ReactNode; style?: React.CSSProperties }) {
  return (
    <div style={{ background: "#fff", borderRadius: 10, border: "1px solid #e5e7eb", padding: 20, ...style }}>
      {children}
    </div>
  );
}

// ─── Stat tile ────────────────────────────────────────────────────────────────
function StatTile({ label, value, sub, accent }: { label: string; value: string | number; sub?: string; accent?: boolean }) {
  return (
    <Card style={{ padding: "16px 20px" }}>
      <div style={{ fontSize: 11, color: "#6b7280", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: 6 }}>{label}</div>
      <div style={{ fontSize: 26, fontWeight: 800, fontFamily: "'DM Mono', monospace", color: accent ? "#F5B800" : "#0F1F4B", letterSpacing: "-0.02em" }}>{value}</div>
      {sub && <div style={{ fontSize: 11, color: "#9ca3af", marginTop: 4 }}>{sub}</div>}
    </Card>
  );
}

// ─── TABS_DEF ─────────────────────────────────────────────────────────────────
const TABS: { key: TabType; label: string; icon: string }[] = [
  { key: "similar", label: "Benzer", icon: "≈" },
  { key: "related", label: "İlişkili", icon: "∞" },
  { key: "questions", label: "Sorular", icon: "?" },
  { key: "low_volume", label: "Düşük Hacim", icon: "↓" },
];

// ─── PRESET SECTORS ───────────────────────────────────────────────────────────
const PRESET_SECTORS = [
  { label: "Otomotiv"}, { label: "E-ticaret" },
  { label: "Hukuk" }, { label: "Sağlık" },
  { label: "Gayrimenkul" }, { label: "Restoran" },
];

// ─── Overview page ────────────────────────────────────────────────────────────
function OverviewPage({
  sector,
  keyword,
  onViewReport,
  data // <--- Yeni prop!
}: {
  sector: string;
  keyword: string;
  onViewReport: (tab: TabType) => void;
  data: Record<string, KeywordData[]> | null; // API datası veya null
}) {
  
  // Eğer dışarıdan gerçek data geldiyse onu kullan, gelmediyse mock veriyi çek
  const similar = useMemo(() => data ? data.similar : getKeywords(sector, "similar"), [sector, data]);
  const related = useMemo(() => data ? data.related : getKeywords(sector, "related"), [sector, data]);
  const questions = useMemo(() => data ? data.questions : getKeywords(sector, "questions"), [sector, data]);
  const lowVol = useMemo(() => data ? data.low_volume : getKeywords(sector, "low_volume"), [sector, data]);
  const allKws = [...similar, ...related, ...questions, ...lowVol];
  const totalVol = allKws.reduce((s, k) => s + k.searchVolume, 0);
  const avgDiff = allKws.length ? Math.round(allKws.reduce((s, k) => s + k.difficulty, 0) / allKws.length) : 0;
  const avgCpc = allKws.length ? (allKws.reduce((s, k) => s + k.cpc, 0) / allKws.length).toFixed(2) : "0.00";

  const intentCounts = allKws.reduce((acc, k) => { acc[k.intent] = (acc[k.intent] || 0) + 1; return acc; }, {} as Record<string, number>);
  const intentItems = Object.entries(intentCounts).map(([intent, count]) => ({
    label: INTENT_CFG[intent as SearchIntent].label,
    value: count,
    color: INTENT_CFG[intent as SearchIntent].color,
  }));

  const topByVol = [...allKws].sort((a, b) => b.searchVolume - a.searchVolume).slice(0, 6);
  const tabDist = [
    { label: "Benzer", value: similar.length, color: "#0F1F4B" },
    { label: "İlişkili", value: related.length, color: "#3354b0" },
    { label: "Sorular", value: questions.length, color: "#F5B800" },
    { label: "Düşük", value: lowVol.length, color: "#d1d5db" },
  ];

  function KwIdeasSection({ title, items, tab, hint }: { title: string; items: KeywordData[]; tab: TabType; hint: string }) {
    const topItems = items.slice(0, 5);
    if (items.length === 0) return null;
    return (
      <Card style={{ marginBottom: 16 }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 14 }}>
          <div>
            <div style={{ fontWeight: 700, fontSize: 14, color: "#111827" }}>{title}</div>
            <div style={{ fontSize: 11, color: "#9ca3af", marginTop: 2 }}>{hint}</div>
          </div>
          <span style={{ fontSize: 11, color: "#9ca3af" }}>{items.length} kelime</span>
        </div>
        <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <thead>
            <tr style={{ borderBottom: "1px solid #f3f4f6" }}>
              <th style={{ textAlign: "left", padding: "6px 0", fontSize: 11, color: "#9ca3af", fontWeight: 600 }}>Kelime</th>
              <th style={{ textAlign: "right", padding: "6px 0", fontSize: 11, color: "#9ca3af", fontWeight: 600 }}>Hacim</th>
              <th style={{ textAlign: "center", padding: "6px 8px", fontSize: 11, color: "#9ca3af", fontWeight: 600 }}>Zorluk</th>
            </tr>
          </thead>
          <tbody>
            {topItems.map(kw => (
              <tr key={kw.keyword} style={{ borderBottom: "1px solid #f9fafb" }}>
                <td style={{ padding: "8px 0", fontSize: 13, color: "#111827", fontWeight: 500 }}>{kw.keyword}</td>
                <td style={{ padding: "8px 0", textAlign: "right", fontFamily: "'DM Mono', monospace", fontSize: 13, fontWeight: 600, color: "#374151" }}>{fmtVol(kw.searchVolume)}</td>
                <td style={{ padding: "8px 8px", textAlign: "center" }}>
                  <div style={{
                    display: "inline-block", width: 28, height: 28, borderRadius: "50%",
                    border: `2px solid ${kw.difficulty >= 70 ? "#ef4444" : kw.difficulty >= 45 ? "#f97316" : "#22c55e"}`,
                    lineHeight: "24px", textAlign: "center", fontSize: 10, fontWeight: 700,
                    color: kw.difficulty >= 70 ? "#ef4444" : kw.difficulty >= 45 ? "#f97316" : "#22c55e",
                    fontFamily: "'DM Mono', monospace"
                  }}>{kw.difficulty}</div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <button
          onClick={() => onViewReport(tab)}
          style={{
            marginTop: 12, width: "100%", padding: "8px", borderRadius: 6,
            border: "1px solid #e5e7eb", background: "#f9fafb", cursor: "pointer",
            fontSize: 12, color: "#6b7280", fontWeight: 600, textAlign: "center",
            transition: "background .15s"
          }}
          onMouseEnter={e => (e.currentTarget.style.background = "#f3f4f6")}
          onMouseLeave={e => (e.currentTarget.style.background = "#f9fafb")}
        >
          Detaylı raporu gör ({items.length.toLocaleString()}) →
        </button>
      </Card>
    );
  }

  return (
    <div className="fade-in">
      {/* Top stats */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 12, marginBottom: 20 }}>
        <StatTile label="Toplam Kelime" value={allKws.length} sub="filtrelenmiş & mantıklı" />
        <StatTile label="Toplam Hacim" value={fmtVol(totalVol)} sub="aylık arama" accent />
        <StatTile label="Ortalama Zorluk" value={avgDiff} sub={avgDiff >= 70 ? "Yüksek rekabet" : avgDiff >= 45 ? "Orta rekabet" : "Düşük rekabet"} />
        <StatTile label="Ortalama CPC" value={`$${avgCpc}`} sub="tıklama maliyeti" />
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 16, marginBottom: 20 }}>
        <Card>
          <div style={{ fontSize: 12, fontWeight: 700, color: "#374151", marginBottom: 14 }}>Sekme Dağılımı</div>
          <BarChart items={tabDist} />
        </Card>
        <Card>
          <div style={{ fontSize: 12, fontWeight: 700, color: "#374151", marginBottom: 14 }}>Top 6 – Arama Hacmi</div>
          <HorizBars items={topByVol.map(k => ({ label: k.keyword, value: k.searchVolume }))} />
        </Card>
        <Card>
          <div style={{ fontSize: 12, fontWeight: 700, color: "#374151", marginBottom: 14 }}>Arama Niyeti Dağılımı</div>
          <RatioBars items={intentItems} />
          <div style={{ marginTop: 16 }}>
            <div style={{ fontSize: 12, fontWeight: 700, color: "#374151", marginBottom: 10 }}>Zorluk Dağılımı</div>
            <HorizBars items={[
              { label: "Çok Kolay (0-24)", value: allKws.filter(k => k.difficulty < 25).length, color: "#22c55e" },
              { label: "Kolay (25-44)", value: allKws.filter(k => k.difficulty >= 25 && k.difficulty < 45).length, color: "#84cc16" },
              { label: "Orta (45-69)", value: allKws.filter(k => k.difficulty >= 45 && k.difficulty < 70).length, color: "#f97316" },
              { label: "Zor (70+)", value: allKws.filter(k => k.difficulty >= 70).length, color: "#ef4444" },
            ].filter(i => i.value > 0).map(i => ({ ...i, sub: `${i.value} kw` }))} />
          </div>
        </Card>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
        <div>
          <KwIdeasSection title="Benzer Kelimeler" hint="Doğrudan seed kelimeye benzer" items={similar} tab="similar" />
          <KwIdeasSection title="Sorular" hint="Kullanıcıların sorduğu sorular" items={questions} tab="questions" />
        </div>
        <div>
          <KwIdeasSection title="İlişkili Kelimeler" hint="Geniş kapsamlı ilişkili terimler" items={related} tab="related" />
          <KwIdeasSection title="Düşük Hacimli (Uzun Kuyruk)" hint="Daha az rekabetli niche kelimeler" items={lowVol} tab="low_volume" />
        </div>
      </div>
    </div>
  );
}

// ─── SERP Overview page ───────────────────────────────────────────────────────
function SerpPage({ sector, keyword }: { sector: string; keyword: string }) {
  const results = useMemo(() => {
    const mock = getSerpResults(sector);
    // Eğer gelen mock veri "Otomotiv" ise ve aradığımız şey otomotiv değilse, kelimeye özel dinamik siteler uydur!
    if (sector.toLowerCase() !== "otomotiv" && mock[0]?.domain === "sahibinden.com") {
      const cleanWord = (keyword || sector).replace(/\s+/g, "").toLowerCase();
      const displayWord = keyword || sector;
      return [
        { position: 1, prevPosition: 1, domain: `eniyi${cleanWord}.com`, title: `En İyi ${displayWord} Fiyatları ve Modelleri`, url: `eniyi${cleanWord}.com/kategori`, traffic: 37400, trafficCost: 1400, keywordsTotal: 1800, dt: 89, pt: 27, backlinks: 282, referringDomains: 242, features: ["reviews", "sitelinks"] as SerpFeature[] },
        { position: 2, prevPosition: 3, domain: `ucuz${cleanWord}al.net`, title: `${displayWord} Satın Al - İndirimli Ürünler`, url: `ucuz${cleanWord}al.net`, traffic: 32900, trafficCost: 2100, keywordsTotal: 1900, dt: 75, pt: 15, backlinks: 7, referringDomains: 0, features: ["reviews"] as SerpFeature[] },
        { position: 3, prevPosition: 2, domain: `${cleanWord}rehberi.org`, title: `${displayWord} Nedir, Nasıl Seçilir? - Dev Rehber`, url: `${cleanWord}rehberi.org/anasayfa`, traffic: 18200, trafficCost: 890, keywordsTotal: 1200, dt: 62, pt: 18, backlinks: 145, referringDomains: 98, features: ["images", "ads"] as SerpFeature[] },
        { position: 4, prevPosition: 4, domain: `${cleanWord}blog.com`, title: `${displayWord} Hakkında Bilmeniz Gereken Her Şey`, url: `${cleanWord}blog.com`, traffic: 12100, trafficCost: 450, keywordsTotal: 920, dt: 55, pt: 12, backlinks: 89, referringDomains: 64, features: ["paa", "images"] as SerpFeature[] },
      ];
    }
    return mock;
  }, [sector, keyword]);

  const kws = useMemo(() => getKeywords(sector, "similar"), [sector]);
  const mainKw = kws[0];

  const [sfFilter, setSfFilter] = useState<Set<SerpFeature>>(new Set());
  const serpFeaturesList: SerpFeature[] = ["video", "images", "reviews", "paa", "local", "sitelinks", "featured", "ads"];
  // Token'ı modal'dan alıp saklamak için
const [apiToken, setApiToken] = useState<string>(""); 

// Backend'den gelen gerçek veriyi tutmak için
const [realData, setRealData] = useState<Record<string, KeywordData[]> | null>(null);

// Hata yönetimi için
const [error, setError] = useState<string | null>(null);

  const filtered = sfFilter.size === 0
    ? results
    : results.filter(r => [...sfFilter].some(f => r.features.includes(f)));

  return (
    <div className="fade-in">
      {/* Top metrics */}
      {mainKw && (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 12, marginBottom: 20 }}>
          <StatTile label="Zorluk" value={mainKw.difficulty} sub="Güncellenmiş" />
          <StatTile label="Arama Hacmi" value={fmtVol(mainKw.searchVolume)} sub="aylık" accent />
          <StatTile label="CPC" value={`$${mainKw.cpc.toFixed(2)}`} sub="tıklama maliyeti" />
          <StatTile label="Rekabet" value={(mainKw.competition * 100).toFixed(0)} sub="0-100 arası" />
        </div>
      )}

      <div style={{ display: "grid", gridTemplateColumns: "220px 1fr", gap: 16 }}>
        {/* SERP Features filter */}
        <Card style={{ alignSelf: "start" }}>
          <div style={{ fontSize: 12, fontWeight: 700, color: "#374151", marginBottom: 12 }}>SERP Özellikleri Filtresi</div>
          <div style={{ display: "flex", flexDirection: "column", gap: 7 }}>
            {serpFeaturesList.map(f => {
              const on = sfFilter.has(f);
              return (
                <label key={f} style={{ display: "flex", alignItems: "center", gap: 8, cursor: "pointer", fontSize: 12, color: "#374151" }}>
                  <input type="checkbox" checked={on}
                    onChange={() => setSfFilter(prev => { const n = new Set(prev); on ? n.delete(f) : n.add(f); return n; })}
                    style={{ accentColor: "#F5B800", width: 14, height: 14 }} />
                  <span style={{ fontSize: 14 }}>{SF_LABEL[f]}</span>
                  {SF_NAME[f]}
                </label>
              );
            })}
          </div>
          {sfFilter.size > 0 && (
            <button onClick={() => setSfFilter(new Set())} style={{ marginTop: 10, width: "100%", padding: "6px", borderRadius: 5, border: "1px solid #e5e7eb", background: "#f9fafb", cursor: "pointer", fontSize: 12, color: "#6b7280" }}>
              Temizle
            </button>
          )}
        </Card>

        {/* Results table */}
        <Card style={{ padding: 0, overflow: "hidden" }}>
          <div style={{ padding: "14px 20px", borderBottom: "1px solid #f3f4f6", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <div style={{ fontSize: 14, fontWeight: 700, color: "#111827" }}>
              SERP Sonuçları
              <span style={{ marginLeft: 8, fontSize: 12, color: "#9ca3af", fontWeight: 400 }}>"{keyword || sector.toLowerCase()}" — {filtered.length} sonuç</span>
            </div>
            <button style={{ display: "flex", alignItems: "center", gap: 6, padding: "6px 12px", borderRadius: 6, border: "1px solid #e5e7eb", background: "#f9fafb", cursor: "pointer", fontSize: 12, color: "#6b7280" }}>
              <Ico.download /> Export
            </button>
          </div>
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12 }}>
              <thead>
                <tr style={{ background: "#f9fafb", borderBottom: "1px solid #f3f4f6" }}>
                  {["Pos.", "Sayfa", "Trafik", "Trafik Maliyeti", "Anahtar Kelimeler", "DT", "PT", "Backlink", "Domain"].map(h => (
                    <th key={h} style={{ padding: "9px 12px", textAlign: h === "Sayfa" ? "left" : "center", color: "#9ca3af", fontWeight: 600, fontSize: 11, letterSpacing: "0.04em", textTransform: "uppercase", whiteSpace: "nowrap" }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filtered.map((r, idx) => {
                  const change = r.prevPosition - r.position;
                  return (
                    <tr key={idx} style={{ borderBottom: "1px solid #f9fafb", transition: "background .1s" }}
                      onMouseEnter={e => (e.currentTarget.style.background = "#fafbff")}
                      onMouseLeave={e => (e.currentTarget.style.background = "")}>
                      <td style={{ padding: "12px", textAlign: "center" }}>
                        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 2 }}>
                          <span style={{ fontSize: 15, fontWeight: 800, fontFamily: "'DM Mono', monospace", color: "#0F1F4B" }}>{r.position}</span>
                          {change !== 0 && (
                            <span style={{ fontSize: 10, fontWeight: 600, color: change > 0 ? "#22c55e" : "#ef4444" }}>
                              {change > 0 ? "▲" : "▼"}{Math.abs(change)}
                            </span>
                          )}
                        </div>
                      </td>
                      <td style={{ padding: "12px", maxWidth: 260 }}>
                        <div style={{ fontWeight: 600, color: "#111827", fontSize: 13, marginBottom: 2 }}>{r.title}</div>
                        <div style={{ display: "flex", alignItems: "center", gap: 5 }}>
                          <span style={{ fontSize: 11, color: "#2563eb" }}>{r.url}</span>
                          <Ico.ext />
                        </div>
                        <div style={{ marginTop: 5, display: "flex", gap: 4, flexWrap: "wrap" }}>
                          {r.features.map(f => (
                            <span key={f} title={SF_NAME[f]} style={{ fontSize: 11, padding: "1px 5px", borderRadius: 3, background: "#f3f4f6", color: "#6b7280" }}>
                              {SF_LABEL[f]} {SF_NAME[f]}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td style={{ padding: "12px", textAlign: "center", fontFamily: "'DM Mono', monospace", fontWeight: 600 }}>{fmtVol(r.traffic)}</td>
                      <td style={{ padding: "12px", textAlign: "center", fontFamily: "'DM Mono', monospace" }}>{fmtMoney(r.trafficCost)}</td>
                      <td style={{ padding: "12px", textAlign: "center", fontFamily: "'DM Mono', monospace" }}>{fmtVol(r.keywordsTotal)}</td>
                      <td style={{ padding: "12px", textAlign: "center" }}>
                        <div>
                          <div style={{ fontFamily: "'DM Mono', monospace", fontWeight: 700, fontSize: 12 }}>{r.dt}</div>
                          <div style={{ height: 3, background: "#f3f4f6", borderRadius: 2, marginTop: 3, width: 40, margin: "3px auto 0" }}>
                            <div style={{ width: `${r.dt}%`, height: "100%", background: "#0F1F4B", borderRadius: 2 }} />
                          </div>
                        </div>
                      </td>
                      <td style={{ padding: "12px", textAlign: "center" }}>
                        <div style={{ fontFamily: "'DM Mono', monospace", fontWeight: 700, fontSize: 12 }}>{r.pt}</div>
                      </td>
                      <td style={{ padding: "12px", textAlign: "center", fontFamily: "'DM Mono', monospace", fontSize: 12 }}>{fmtVol(r.backlinks)}</td>
                      <td style={{ padding: "12px", textAlign: "center", fontFamily: "'DM Mono', monospace", fontSize: 12 }}>{r.referringDomains}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
    </div>
  );
}

// ─── Keyword Suggestions page ─────────────────────────────────────────────────
function SuggestionsPage({
  sector,
  defaultTab,
  onAddToManager,
  managerKeywords,
  data,
}: {
  sector: string;
  defaultTab: TabType;
  onAddToManager: (kws: KeywordData[]) => void;
  managerKeywords: KeywordData[];
  data: Record<string, KeywordData[]> | null;
}) {
  const [activeTab, setActiveTab] = useState<TabType>(defaultTab);
  const [filterQuery, setFilterQuery] = useState("");
  const [sortCol, setSortCol] = useState<"difficulty" | "searchVolume" | "cpc" | "competition">("searchVolume");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");
  const [favorites, setFavorites] = useState<Set<string>>(new Set());
  const [selectedRows, setSelectedRows] = useState<Set<string>>(new Set());
  const [treeSortBy, setTreeSortBy] = useState<"count" | "volume">("volume");
  const [expandedCats, setExpandedCats] = useState<Set<string>>(new Set());
  const [selectedCat, setSelectedCat] = useState<string | null>(null);
  const [showFilterPanel, setShowFilterPanel] = useState(false);
  const [diffRange, setDiffRange] = useState<[number, number]>([0, 100]);

  const allTabKws = useMemo(() => {
    return data ? (data[activeTab] || []) : getKeywords(sector, activeTab);
  }, [sector, activeTab, data]);

  useEffect(() => {
    setActiveTab(defaultTab);
  }, [defaultTab]);

  useEffect(() => {
    setSelectedCat(null);
    setExpandedCats(new Set());
  }, [activeTab, sector]);

  const tree = useMemo(() => buildTree(allTabKws, treeSortBy), [allTabKws, treeSortBy]);

  const keywords = useMemo(() => {
    let kws = filterQuery ? getKeywords(sector, activeTab, filterQuery) : allTabKws;
    if (selectedCat) kws = kws.filter(k => k.category === selectedCat);
    kws = kws.filter(k => k.difficulty >= diffRange[0] && k.difficulty <= diffRange[1]);
    return [...kws].sort((a, b) => {
      const av = a[sortCol] as number, bv = b[sortCol] as number;
      return sortDir === "desc" ? bv - av : av - bv;
    });
  }, [sector, activeTab, filterQuery, selectedCat, sortCol, sortDir, diffRange, allTabKws]);

  const tabCounts = useMemo(() => {
    const o: Record<TabType, number> = { similar: 0, related: 0, questions: 0, low_volume: 0 };
    (["similar", "related", "questions", "low_volume"] as TabType[]).forEach(t => { 
      o[t] = data ? (data[t] ? data[t].length : 0) : getKeywords(sector, t).length; 
    });
    return o;
  }, [sector, data]);

  function toggleSort(col: typeof sortCol) {
    if (sortCol === col) setSortDir(d => d === "desc" ? "asc" : "desc");
    else { setSortCol(col); setSortDir("desc"); }
  }

  function addSelected() {
    const toAdd = keywords.filter(k => selectedRows.has(k.keyword) && !managerKeywords.find(m => m.keyword === k.keyword));
    if (toAdd.length) onAddToManager(toAdd);
    setSelectedRows(new Set());
  }

  const arrow = (col: string) => sortCol === col ? <span style={{ color: "#F5B800", marginLeft: 2 }}>{sortDir === "desc" ? "↓" : "↑"}</span> : <span style={{ opacity: 0.25, marginLeft: 2 }}>↕</span>;

  return (
    <div className="fade-in" style={{ display: "grid", gridTemplateColumns: "220px 1fr", gap: 16 }}>
      {/* Tree */}
      <aside>
        <Card style={{ padding: 0, overflow: "hidden" }}>
          <div style={{ padding: "12px 14px", borderBottom: "1px solid #f3f4f6" }}>
            <div style={{ fontSize: 11, fontWeight: 700, color: "#9ca3af", textTransform: "uppercase", letterSpacing: "0.06em" }}>Kelime Grupları</div>
            {/* Sort buttons */}
            <div style={{ display: "flex", gap: 4, marginTop: 8 }}>
              {(["volume", "count"] as const).map(s => (
                <button key={s} onClick={() => setTreeSortBy(s)} style={{
                  flex: 1, padding: "4px 0", borderRadius: 5, border: "none", cursor: "pointer", fontSize: 11,
                  background: treeSortBy === s ? "#0F1F4B" : "#f3f4f6",
                  color: treeSortBy === s ? "#fff" : "#6b7280", fontWeight: treeSortBy === s ? 700 : 400, transition: "all .15s"
                }}>
                  {s === "volume" ? "Hacme Göre" : "Sayıya Göre"}
                </button>
              ))}
            </div>
          </div>

          {/* All keywords row */}
          <button
            onClick={() => setSelectedCat(null)}
            style={{
              width: "100%", display: "flex", alignItems: "center", justifyContent: "space-between",
              padding: "9px 14px", border: "none", cursor: "pointer", textAlign: "left",
              background: !selectedCat ? "#fefce8" : "transparent",
              borderBottom: "1px solid #f9fafb"
            }}
          >
            <span style={{ fontSize: 12, fontWeight: !selectedCat ? 700 : 400, color: !selectedCat ? "#92400e" : "#374151" }}>
              Tüm Kelimeler
            </span>
            <span style={{ fontSize: 11, fontFamily: "'DM Mono', monospace", color: "#9ca3af" }}>
              {allTabKws.length} · {fmtVol(allTabKws.reduce((s, k) => s + k.searchVolume, 0))}
            </span>
          </button>

          <div style={{ overflowY: "auto", maxHeight: 460 }}>
            {tree.map(node => {
              const isOpen = expandedCats.has(node.category);
              const isSelected = selectedCat === node.category;
              return (
                <div key={node.category}>
                  <button
                    onClick={() => {
                      setExpandedCats(prev => { const n = new Set(prev); n.has(node.category) ? n.delete(node.category) : n.add(node.category); return n; });
                      setSelectedCat(isSelected ? null : node.category);
                    }}
                    style={{
                      width: "100%", display: "flex", alignItems: "center", padding: "8px 14px",
                      border: "none", cursor: "pointer", textAlign: "left",
                      background: isSelected ? "#eff6ff" : "transparent", borderBottom: "1px solid #f9fafb"
                    }}
                  >
                    <Ico.chevron open={isOpen} />
                    <span style={{ flex: 1, fontSize: 12, fontWeight: isSelected ? 700 : 400, color: isSelected ? "#1d4ed8" : "#374151", marginLeft: 6, textTransform: "capitalize" }}>
                      {node.category.replace("-", " ")}
                    </span>
                    <div style={{ textAlign: "right" }}>
                      <div style={{ fontSize: 11, fontFamily: "'DM Mono', monospace", color: "#9ca3af" }}>{node.keywords.length}</div>
                      <div style={{ fontSize: 10, color: "#d1d5db" }}>{fmtVol(node.totalVolume)}</div>
                    </div>
                  </button>
                  {isOpen && (
                    <div style={{ paddingLeft: 0 }}>
                      {node.keywords.map(kw => (
                        <button
                          key={kw.keyword}
                          onClick={() => { setSelectedCat(node.category); setFilterQuery(kw.keyword); }}
                          style={{
                            width: "100%", display: "flex", alignItems: "center", justifyContent: "space-between",
                            padding: "6px 14px 6px 30px", border: "none", cursor: "pointer", textAlign: "left",
                            background: filterQuery === kw.keyword ? "#fefce8" : "#fafafa",
                            borderBottom: "1px solid #f3f4f6", transition: "background .1s"
                          }}
                          onMouseEnter={e => { if (filterQuery !== kw.keyword) e.currentTarget.style.background = "#f3f4f6"; }}
                          onMouseLeave={e => { e.currentTarget.style.background = filterQuery === kw.keyword ? "#fefce8" : "#fafafa"; }}
                        >
                          <span style={{ fontSize: 11, color: "#4b5563", lineHeight: 1.3 }}>{kw.keyword}</span>
                          <span style={{ fontSize: 10, fontFamily: "'DM Mono', monospace", color: "#9ca3af", flexShrink: 0, marginLeft: 4 }}>{fmtVol(kw.searchVolume)}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </Card>
      </aside>

      {/* Main table */}
      <main>
        <Card style={{ padding: 0, overflow: "hidden" }}>
          {/* Tabs */}
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "0 16px", borderBottom: "1px solid #f3f4f6" }}>
            <div style={{ display: "flex" }}>
              {TABS.map(tab => (
                <button
                  key={tab.key}
                  onClick={() => { setActiveTab(tab.key); setSelectedCat(null); setFilterQuery(""); }}
                  style={{
                    padding: "13px 16px", border: "none", cursor: "pointer", background: "transparent",
                    color: activeTab === tab.key ? "#0F1F4B" : "#9ca3af",
                    fontSize: 13, fontWeight: activeTab === tab.key ? 700 : 400,
                    borderBottom: activeTab === tab.key ? "2px solid #F5B800" : "2px solid transparent",
                    marginBottom: -1, transition: "all .15s", display: "flex", alignItems: "center", gap: 5
                  }}
                >
                  <span style={{ fontSize: 15 }}>{tab.icon}</span>
                  {tab.label}
                  <span style={{
                    fontSize: 10, padding: "1px 6px", borderRadius: 8, fontFamily: "'DM Mono', monospace",
                    background: activeTab === tab.key ? "#fef9c3" : "#f3f4f6",
                    color: activeTab === tab.key ? "#92400e" : "#9ca3af"
                  }}>
                    {tabCounts[tab.key]}
                  </span>
                </button>
              ))}
            </div>
            <div style={{ display: "flex", gap: 8 }}>
              <div style={{
                display: "flex", alignItems: "center", gap: 6,
                background: "#f9fafb", border: "1px solid #e5e7eb", borderRadius: 7, padding: "0 10px"
              }}>
                <Ico.search />
                <input
                  value={filterQuery}
                  onChange={e => setFilterQuery(e.target.value)}
                  placeholder="Kelime ara..."
                  style={{ background: "none", border: "none", outline: "none", color: "#111827", fontSize: 13, width: 140, padding: "6px 0" }}
                />
                {filterQuery && <button onClick={() => setFilterQuery("")} style={{ background: "none", border: "none", cursor: "pointer", color: "#9ca3af", fontSize: 16, lineHeight: 1 }}>×</button>}
              </div>
              <button
                onClick={() => setShowFilterPanel(!showFilterPanel)}
                style={{
                  padding: "6px 12px", borderRadius: 7, border: "1px solid #e5e7eb",
                  background: showFilterPanel ? "#fefce8" : "#f9fafb", cursor: "pointer", fontSize: 12,
                  color: showFilterPanel ? "#92400e" : "#6b7280", fontWeight: 600
                }}
              >
                Filtre
              </button>
              <button style={{ padding: "6px 12px", borderRadius: 7, border: "1px solid #e5e7eb", background: "#f9fafb", cursor: "pointer", fontSize: 12, color: "#6b7280", display: "flex", alignItems: "center", gap: 5 }}>
                <Ico.download /> Export
              </button>
            </div>
          </div>

          {/* Filter panel */}
          {showFilterPanel && (
            <div style={{ padding: "12px 16px", borderBottom: "1px solid #f3f4f6", background: "#fafafa", display: "flex", gap: 20, alignItems: "flex-end" }}>
              <div>
                <div style={{ fontSize: 11, color: "#9ca3af", fontWeight: 600, marginBottom: 5 }}>Zorluk Aralığı</div>
                <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
                  <input type="number" min={0} max={100} value={diffRange[0]} onChange={e => setDiffRange([+e.target.value, diffRange[1]])}
                    style={{ width: 56, padding: "5px 8px", borderRadius: 5, border: "1px solid #e5e7eb", fontSize: 13, color: "#111827" }} />
                  <span style={{ color: "#9ca3af" }}>–</span>
                  <input type="number" min={0} max={100} value={diffRange[1]} onChange={e => setDiffRange([diffRange[0], +e.target.value])}
                    style={{ width: 56, padding: "5px 8px", borderRadius: 5, border: "1px solid #e5e7eb", fontSize: 13, color: "#111827" }} />
                </div>
              </div>
              <button onClick={() => setDiffRange([0, 100])} style={{ padding: "6px 12px", borderRadius: 6, border: "1px solid #e5e7eb", background: "#fff", cursor: "pointer", fontSize: 12, color: "#6b7280" }}>
                Sıfırla
              </button>
            </div>
          )}

          {/* Table */}
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12 }}>
              <thead>
                <tr style={{ background: "#f9fafb", borderBottom: "1px solid #f3f4f6" }}>
                  <th style={{ padding: "9px 14px", width: 36 }}>
                    <input type="checkbox" style={{ accentColor: "#F5B800" }}
                      onChange={e => setSelectedRows(e.target.checked ? new Set(keywords.map(k => k.keyword)) : new Set())} />
                  </th>
                  <th style={{ padding: "9px 14px", textAlign: "left", fontSize: 11, color: "#9ca3af", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.05em" }}>Anahtar Kelime</th>
                  <th onClick={() => toggleSort("difficulty")} style={{ padding: "9px 14px", textAlign: "center", fontSize: 11, color: "#9ca3af", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.05em", cursor: "pointer", whiteSpace: "nowrap" }}>Zorluk{arrow("difficulty")}</th>
                  <th onClick={() => toggleSort("searchVolume")} style={{ padding: "9px 14px", textAlign: "right", fontSize: 11, color: "#9ca3af", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.05em", cursor: "pointer", whiteSpace: "nowrap" }}>Hacim{arrow("searchVolume")}</th>
                  <th style={{ padding: "9px 14px", textAlign: "center", fontSize: 11, color: "#9ca3af", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.05em" }}>Trend</th>
                  <th style={{ padding: "9px 14px", textAlign: "center", fontSize: 11, color: "#9ca3af", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.05em" }}>Niyet</th>
                  <th onClick={() => toggleSort("cpc")} style={{ padding: "9px 14px", textAlign: "right", fontSize: 11, color: "#9ca3af", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.05em", cursor: "pointer", whiteSpace: "nowrap" }}>CPC{arrow("cpc")}</th>
                  <th onClick={() => toggleSort("competition")} style={{ padding: "9px 14px", textAlign: "center", fontSize: 11, color: "#9ca3af", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.05em", cursor: "pointer", whiteSpace: "nowrap" }}>Rekabet{arrow("competition")}</th>
                  <th style={{ padding: "9px 14px", textAlign: "left", fontSize: 11, color: "#9ca3af", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.05em" }}>SERP</th>
                </tr>
              </thead>
              <tbody>
                {keywords.length === 0 ? (
                  <tr><td colSpan={9} style={{ padding: "40px 0", textAlign: "center", color: "#9ca3af" }}>Bu filtre için kelime bulunamadı</td></tr>
                ) : keywords.map((kw, idx) => (
                  <tr key={kw.keyword}
                    style={{ borderBottom: "1px solid #f9fafb", background: selectedRows.has(kw.keyword) ? "#fefce8" : "transparent" }}
                    onMouseEnter={e => { if (!selectedRows.has(kw.keyword)) e.currentTarget.style.background = "#fafbff"; }}
                    onMouseLeave={e => { e.currentTarget.style.background = selectedRows.has(kw.keyword) ? "#fefce8" : "transparent"; }}>
                    <td style={{ padding: "10px 14px" }}>
                      <input type="checkbox" checked={selectedRows.has(kw.keyword)} onChange={() => setSelectedRows(prev => { const n = new Set(prev); n.has(kw.keyword) ? n.delete(kw.keyword) : n.add(kw.keyword); return n; })} style={{ accentColor: "#F5B800" }} />
                    </td>
                    <td style={{ padding: "10px 14px" }}>
                      <div style={{ display: "flex", alignItems: "flex-start", gap: 8 }}>
                        <button onClick={() => setFavorites(prev => { const n = new Set(prev); n.has(kw.keyword) ? n.delete(kw.keyword) : n.add(kw.keyword); return n; })} style={{ background: "none", border: "none", cursor: "pointer", padding: 0, marginTop: 1 }}>
                          <Ico.star on={favorites.has(kw.keyword)} />
                        </button>
                        <div>
                          <div style={{ fontWeight: 600, color: "#111827", fontSize: 13 }}>{kw.keyword}</div>
                          <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 2 }}>
                            <span style={{ fontSize: 10, color: "#9ca3af", textTransform: "capitalize" }}>{kw.category.replace("-", " ")}</span>
                            {kw.relevance >= 0.9 && <span style={{ fontSize: 10, color: "#16a34a", fontWeight: 600 }}>● {Math.round(kw.relevance * 100)}% uygun</span>}
                            {kw.relevance < 0.9 && kw.relevance >= 0.7 && <span style={{ fontSize: 10, color: "#ca8a04", fontWeight: 600 }}>● {Math.round(kw.relevance * 100)}% uygun</span>}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td style={{ padding: "10px 14px", textAlign: "center" }}><DiffBadge score={kw.difficulty} /></td>
                    <td style={{ padding: "10px 14px", textAlign: "right", fontFamily: "'DM Mono', monospace", fontWeight: 700, fontSize: 13, color: "#111827" }}>{fmtVol(kw.searchVolume)}</td>
                    <td style={{ padding: "10px 14px", textAlign: "center" }}><Spark data={kw.trend} /></td>
                    <td style={{ padding: "10px 14px", textAlign: "center" }}><IntentBadge intent={kw.intent} /></td>
                    <td style={{ padding: "10px 14px", textAlign: "right", fontFamily: "'DM Mono', monospace", fontSize: 12 }}>${kw.cpc.toFixed(2)}</td>
                    <td style={{ padding: "10px 14px", textAlign: "center" }}>
                      <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 5 }}>
                        <div style={{ width: 40, height: 4, borderRadius: 2, background: "#f3f4f6", overflow: "hidden" }}>
                          <div style={{ width: `${kw.competition * 100}%`, height: "100%", background: kw.competition >= 0.7 ? "#ef4444" : kw.competition >= 0.5 ? "#f97316" : "#22c55e", borderRadius: 2 }} />
                        </div>
                        <span style={{ fontSize: 10, fontFamily: "'DM Mono', monospace", color: "#9ca3af" }}>{(kw.competition * 100).toFixed(0)}</span>
                      </div>
                    </td>
                    <td style={{ padding: "10px 14px" }}>
                      <div style={{ display: "flex", gap: 3, flexWrap: "wrap" }}>
                        {kw.serpFeatures.map(f => (
                          <span key={f} title={SF_NAME[f]} style={{ fontSize: 11, padding: "1px 4px", borderRadius: 3, background: "#f3f4f6", color: "#6b7280" }}>{SF_LABEL[f]}</span>
                        ))}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Bulk actions */}
          {selectedRows.size > 0 && (
            <div style={{ borderTop: "1px solid #fef3c7", padding: "11px 16px", display: "flex", alignItems: "center", gap: 10, background: "#fefce8" }}>
              <span style={{ fontSize: 13, color: "#92400e", fontWeight: 700 }}>{selectedRows.size} kelime seçildi</span>
              <button
                onClick={addSelected}
                style={{
                  display: "flex", alignItems: "center", gap: 5, padding: "6px 14px", borderRadius: 6,
                  border: "1px solid #F5B800", background: "#F5B800", cursor: "pointer", fontSize: 13, fontWeight: 700, color: "#0F1F4B"
                }}
              >
                <Ico.plus /> Keyword Manager'a Ekle
              </button>
              <button onClick={() => setSelectedRows(new Set())} style={{ padding: "6px 12px", borderRadius: 6, border: "1px solid #e5e7eb", background: "#fff", cursor: "pointer", fontSize: 12, color: "#6b7280" }}>
                Seçimi Temizle
              </button>
            </div>
          )}
        </Card>
      </main>
    </div>
  );
}

// ─── Keyword Manager panel ────────────────────────────────────────────────────
function KMPanel({ keywords, onRemove, onClose }: { keywords: KeywordData[]; onRemove: (kw: string) => void; onClose: () => void }) {
  return (
    <div className="slide-in" style={{
      position: "fixed", right: 0, top: 0, bottom: 0, width: 360,
      background: "#fff", borderLeft: "1px solid #e5e7eb", zIndex: 200,
      display: "flex", flexDirection: "column", boxShadow: "-8px 0 32px rgba(0,0,0,0.06)"
    }}>
      <div style={{ padding: "16px 20px", borderBottom: "1px solid #f3f4f6", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <div>
          <div style={{ fontWeight: 800, fontSize: 15, color: "#111827" }}>Keyword Manager</div>
          <div style={{ fontSize: 11, color: "#9ca3af", marginTop: 2 }}>{keywords.length} kelime kayıtlı</div>
        </div>
        <div style={{ display: "flex", gap: 8 }}>
        <button 
           onClick={() => exportToCSV(keywords, "keyword_manager_verileri.csv")}
           style={{ display: "flex", alignItems: "center", gap: 5, padding: "6px 12px", borderRadius: 6, border: "1px solid #e5e7eb", background: "#f9fafb", cursor: "pointer", fontSize: 12, color: "#6b7280" }}
            >
          <Ico.download /> Export
        </button>
          <button onClick={onClose} style={{ width: 32, height: 32, borderRadius: 6, border: "1px solid #e5e7eb", background: "#f9fafb", cursor: "pointer", fontSize: 18, color: "#6b7280", lineHeight: 1 }}>×</button>
        </div>
      </div>

      <div style={{ flex: 1, overflowY: "auto", padding: "8px 0" }}>
        {keywords.length === 0 ? (
          <div style={{ padding: "40px 20px", textAlign: "center", color: "#9ca3af" }}>
            <div style={{ fontSize: 32, marginBottom: 10 }}>📋</div>
            <div style={{ fontSize: 13 }}>Henüz kelime eklenmedi</div>
            <div style={{ fontSize: 12, marginTop: 6 }}>Tablodan seçip "Keyword Manager'a Ekle" butonuna tıklayın</div>
          </div>
        ) : keywords.map(kw => (
          <div key={kw.keyword} style={{
            padding: "10px 16px", borderBottom: "1px solid #f9fafb",
            display: "flex", alignItems: "center", gap: 10
          }}>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 13, fontWeight: 600, color: "#111827", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{kw.keyword}</div>
              <div style={{ display: "flex", gap: 10, marginTop: 3 }}>
                <span style={{ fontSize: 11, color: "#9ca3af" }}>Hacim: <strong style={{ color: "#374151" }}>{fmtVol(kw.searchVolume)}</strong></span>
                <span style={{ fontSize: 11, color: "#9ca3af" }}>CPC: <strong style={{ color: "#374151" }}>${kw.cpc.toFixed(2)}</strong></span>
                <IntentBadge intent={kw.intent} />
              </div>
            </div>
            <div style={{
              width: 30, height: 30, borderRadius: "50%",
              border: `2px solid ${kw.difficulty >= 70 ? "#ef4444" : kw.difficulty >= 45 ? "#f97316" : "#22c55e"}`,
              display: "flex", alignItems: "center", justifyContent: "center",
              fontSize: 10, fontWeight: 700,
              color: kw.difficulty >= 70 ? "#ef4444" : kw.difficulty >= 45 ? "#f97316" : "#22c55e",
              fontFamily: "'DM Mono', monospace", flexShrink: 0
            }}>{kw.difficulty}</div>
            <button onClick={() => onRemove(kw.keyword)} style={{ background: "none", border: "none", cursor: "pointer", color: "#d1d5db", padding: 4, borderRadius: 4, flexShrink: 0, transition: "color .15s" }}
              onMouseEnter={e => (e.currentTarget.style.color = "#ef4444")}
              onMouseLeave={e => (e.currentTarget.style.color = "#d1d5db")}>
              <Ico.trash />
            </button>
          </div>
        ))}
      </div>

      {keywords.length > 0 && (
        <div style={{ padding: "12px 16px", borderTop: "1px solid #f3f4f6", background: "#fafafa" }}>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 8, textAlign: "center" }}>
            <div>
              <div style={{ fontSize: 14, fontWeight: 800, fontFamily: "'DM Mono', monospace", color: "#0F1F4B" }}>
                {fmtVol(keywords.reduce((s, k) => s + k.searchVolume, 0))}
              </div>
              <div style={{ fontSize: 10, color: "#9ca3af" }}>Toplam Hacim</div>
            </div>
            <div>
              <div style={{ fontSize: 14, fontWeight: 800, fontFamily: "'DM Mono', monospace", color: "#0F1F4B" }}>
                {Math.round(keywords.reduce((s, k) => s + k.difficulty, 0) / keywords.length)}
              </div>
              <div style={{ fontSize: 10, color: "#9ca3af" }}>Ort. Zorluk</div>
            </div>
            <div>
              <div style={{ fontSize: 14, fontWeight: 800, fontFamily: "'DM Mono', monospace", color: "#F5B800" }}>
                ${(keywords.reduce((s, k) => s + k.cpc, 0) / keywords.length).toFixed(2)}
              </div>
              <div style={{ fontSize: 10, color: "#9ca3af" }}>Ort. CPC</div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── API Connect Modal ────────────────────────────────────────────────────────
function ApiModal({ onClose, onConnect }: { onClose: () => void; onConnect: (token: string) => void }) {
  const [key, setKey] = useState("");
  return (
    <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.4)", zIndex: 300, display: "flex", alignItems: "center", justifyContent: "center" }}>
      <div style={{ background: "#fff", borderRadius: 14, padding: 32, width: 480, maxWidth: "90vw", boxShadow: "0 24px 64px rgba(0,0,0,0.12)" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 20 }}>
          <div style={{ width: 40, height: 40, borderRadius: 10, background: "#fefce8", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <Ico.api />
          </div>
          <div>
            <div style={{ fontWeight: 800, fontSize: 16, color: "#111827" }}>DataForSEO Bağlantısı</div>
            <div style={{ fontSize: 12, color: "#9ca3af", marginTop: 2 }}>Gerçek arama hacimleri ve CPC verileri</div>
          </div>
        </div>
        <div style={{ background: "#f9fafb", borderRadius: 8, padding: 14, marginBottom: 18, border: "1px solid #f3f4f6" }}>
          <div style={{ fontSize: 12, fontWeight: 700, color: "#374151", marginBottom: 6 }}>Endpoint</div>
          <code style={{ fontSize: 11, color: "#6b7280", fontFamily: "'DM Mono', monospace", lineHeight: 1.6 }}>
            DataForSEO Labs · Keyword Ideas<br/>
            → search_volume · cpc · keyword_difficulty
          </code>
        </div>
        <label style={{ fontSize: 12, color: "#6b7280", fontWeight: 600, display: "block", marginBottom: 6 }}>Uygulama şifresi (APP_TOKEN, tanımlı değilse boş bırak)</label>
        <input
          value={key}
          onChange={e => setKey(e.target.value)}
          placeholder="boş bırakılabilir"
          style={{ width: "100%", padding: "10px 14px", borderRadius: 8, border: "1px solid #e5e7eb", fontSize: 14, color: "#111827", outline: "none", fontFamily: "'DM Mono', monospace", marginBottom: 16 }}
        />
        <div style={{ display: "flex", gap: 10 }}>
          <button
            onClick={() => { 
              if (true) { 
                onConnect(key.trim() || "local"); // Girilen token'ı yukarı (App.tsx'e) gönderiyoruz
                onClose(); 
              } 
            }}
            style={{ flex: 1, padding: "10px", borderRadius: 8, border: "none", cursor: "pointer", background: "#F5B800", color: "#0F1F4B", fontWeight: 800, fontSize: 14 }}
          >
            Bağlan
          </button>
          <button onClick={onClose} style={{ flex: 1, padding: "10px", borderRadius: 8, border: "1px solid #e5e7eb", cursor: "pointer", background: "#fff", color: "#374151", fontSize: 14 }}>
            İptal
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Main App ─────────────────────────────────────────────────────────────────
export default function App() {
  const [searchInput, setSearchInput] = useState("");
  const [selectedSector, setSelectedSector] = useState("Otomotiv");
  const [hasSearched, setHasSearched] = useState(false);
  const [loading, setLoading] = useState(false);
  const [activeSector, setActiveSector] = useState("Otomotiv");
  const [activeKeyword, setActiveKeyword] = useState("");
  const [activeView, setActiveView] = useState<View>("overview");
  const [suggestionsTab, setSuggestionsTab] = useState<TabType>("similar");
  const [apiConnected, setApiConnected] = useState(false);
  const [showApiModal, setShowApiModal] = useState(false);
  const [showKM, setShowKM] = useState(false);
  const [kmKeywords, setKmKeywords] = useState<KeywordData[]>([]);
  const [apiToken, setApiToken] = useState<string>(""); 
  const [realData, setRealData] = useState<Record<string, KeywordData[]> | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleSearch() {
    const input = searchInput.trim();
    // Artık bilinmeyen kelimeleri Otomotiv'e zorlamıyoruz, direkt kendi adıyla sektör yapıyoruz:
    const sector = input ? input : selectedSector; 
    
    setLoading(true);
    setError(null);
  
    try {
      if (apiConnected && apiToken) {
        // fetchRealKeywords: DataForSEO'dan çekme, sekmelere dağıtma (bucketing) ve
        // matematiksel skorlama/filtreleme işinin tamamını içeride yapıp doğrudan
        // Record<TabType, KeywordData[]> döner.
        const scoredData = await fetchRealKeywords({ sector, seedKeyword: input, token: apiToken });
        setRealData(scoredData);
      } else {
        // 2. SENARYO: DEMO MODU (Gerçek veriyi sıfırla, alt bileşenler mock kullansın)
        setRealData(null); 
        // Sadece loading animasyonu için küçük bir gecikme
        await new Promise(resolve => setTimeout(resolve, 700));
      }
  
      setActiveSector(sector);
      setActiveKeyword(input);
      setActiveView("overview");
      setHasSearched(true);
  
    } catch (err) {
      // Bir hata olursa kullanıcıyı bilgilendir
      setError("Veriler çekilirken bir hata oluştu. Lütfen token'ı kontrol edin.");
    } finally {
      setLoading(false);
    }
  }

  function handleViewReport(tab: TabType) {
    setSuggestionsTab(tab);
    setActiveView("suggestions");
  }

  function addToManager(kws: KeywordData[]) {
    setKmKeywords(prev => {
      const existing = new Set(prev.map(k => k.keyword));
      const toAdd = kws.filter(k => !existing.has(k.keyword));
      return [...prev, ...toAdd];
    });
    setShowKM(true);
  }

  const NAV_ITEMS: { key: View; label: string }[] = [
    { key: "overview", label: "Genel Bakış" },
    { key: "suggestions", label: "Kelime Önerileri" },
    { key: "serp", label: "SERP Görünümü" },
  ];

  return (
    <div style={{ minHeight: "100vh", background: "#f5f6fb" }}>
      {showApiModal && (
        <ApiModal 
          onClose={() => setShowApiModal(false)} 
          onConnect={(token) => {
            setApiToken(token); // Token'ı state'e kaydet
            setApiConnected(true); // Modu aktifleştir
       }} 
     />
  )}
      {showKM && <KMPanel keywords={kmKeywords} onRemove={kw => setKmKeywords(prev => prev.filter(k => k.keyword !== kw))} onClose={() => setShowKM(false)} />}

      {/* Header */}
      <header style={{
        background: "#fff", borderBottom: "1px solid #e5e7eb",
        padding: "0 32px", height: 58, display: "flex", alignItems: "center", justifyContent: "space-between",
        position: "sticky", top: 0, zIndex: 100, boxShadow: "0 1px 4px rgba(0,0,0,0.04)"
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <div style={{ width: 32, height: 32, borderRadius: 8, background: "#0F1F4B", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <svg width="16" height="16" fill="none" stroke="#F5B800" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/></svg>
          </div>
          <div style={{ fontWeight: 800, fontSize: 15, color: "#0F1F4B", letterSpacing: "-0.02em" }}>
            KeywordRadar <span style={{ fontWeight: 400, color: "#9ca3af", fontSize: 12 }}>by Adresgezgini</span>
          </div>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          {!apiConnected ? (
            <div style={{ display: "flex", alignItems: "center", gap: 5, padding: "4px 10px", borderRadius: 16, background: "#fefce8", border: "1px solid #fde68a" }}>
              <div style={{ width: 6, height: 6, borderRadius: "50%", background: "#F5B800", animation: "pulse 2s infinite" }} />
              <span style={{ fontSize: 11, color: "#92400e", fontWeight: 600 }}>DEMO MODU</span>
            </div>
          ) : (
            <div style={{ display: "flex", alignItems: "center", gap: 5, padding: "4px 10px", borderRadius: 16, background: "#f0fdf4", border: "1px solid #bbf7d0" }}>
              <span style={{ fontSize: 11, color: "#16a34a", fontWeight: 600 }}>✓ Canlı Veri</span>
            </div>
          )}
          <button
            onClick={() => setShowApiModal(true)}
            style={{
              display: "flex", alignItems: "center", gap: 6, padding: "6px 14px", borderRadius: 8,
              border: `1px solid ${apiConnected ? "#bbf7d0" : "#fde68a"}`,
              background: apiConnected ? "#f0fdf4" : "#fefce8",
              color: apiConnected ? "#16a34a" : "#92400e",
              cursor: "pointer", fontSize: 13, fontWeight: 600
            }}
          >
            <Ico.api /> {apiConnected ? "API Bağlı" : "Canlı Veriye Bağlan"}
          </button>
          <button
            onClick={() => setShowKM(!showKM)}
            style={{
              display: "flex", alignItems: "center", gap: 6, padding: "6px 14px", borderRadius: 8,
              border: "1px solid #e5e7eb", background: showKM ? "#f3f4f6" : "#fff",
              cursor: "pointer", fontSize: 13, fontWeight: 600, color: "#374151",
              position: "relative"
            }}
          >
            📋 Keyword Manager
            {kmKeywords.length > 0 && (
              <span style={{
                position: "absolute", top: -5, right: -5, width: 18, height: 18, borderRadius: "50%",
                background: "#F5B800", color: "#0F1F4B", fontSize: 10, fontWeight: 800,
                display: "flex", alignItems: "center", justifyContent: "center"
              }}>{kmKeywords.length}</span>
            )}
          </button>
        </div>
      </header>

      {/* Demo banner */}
      {!apiConnected && (
        <div style={{ background: "#fefce8", borderBottom: "1px solid #fde68a", padding: "8px 32px", display: "flex", alignItems: "center", gap: 8 }}>
          <span style={{ fontSize: 12, color: "#92400e" }}>
            <strong>Demo Modu:</strong> Gerçekçi örnek verilerle çalışıyorsunuz.{" "}
            <button onClick={() => setShowApiModal(true)} style={{ background: "none", border: "none", color: "#0F1F4B", cursor: "pointer", fontWeight: 700, textDecoration: "underline", padding: 0, fontSize: 12 }}>
              Canlı veriye bağlanarak
            </button>{" "}
            gerçek verilere ulaşın.
          </span>
        </div>
      )}

      <div style={{ maxWidth: 1280, margin: "0 auto", padding: "28px 28px 0" }}>
        {/* Search area */}
        <div style={{ background: "#fff", borderRadius: 14, border: "1px solid #e5e7eb", padding: "24px 28px", marginBottom: 24, boxShadow: "0 1px 8px rgba(0,0,0,0.04)" }}>
          <div style={{ fontWeight: 800, fontSize: 20, color: "#0F1F4B", marginBottom: 4, letterSpacing: "-0.02em" }}>
            Web Siteniz İçin Doğru Anahtar Kelimeler
          </div>
          <div style={{ fontSize: 13, color: "#9ca3af", marginBottom: 20 }}>
            Sektörünüzü seçin veya anahtar kelime yazın — mantıksız kelimeler otomatik filtrelenir
          </div>

          {/* Sector chips */}
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 16 }}>
            {PRESET_SECTORS.map(s => {
              const isActive = selectedSector === s.label && !searchInput;
              return (
                <button
                  key={s.label}
                  onClick={() => { setSelectedSector(s.label); setSearchInput(""); }}
                  style={{
                    padding: "7px 16px", borderRadius: 20, cursor: "pointer", fontSize: 13,
                    border: `1px solid ${isActive ? "#0F1F4B" : "#e5e7eb"}`,
                    background: isActive ? "#0F1F4B" : "#fff",
                    color: isActive ? "#fff" : "#374151",
                    fontWeight: isActive ? 700 : 400,
                    display: "flex", alignItems: "center", gap: 6, transition: "all .15s"
                  }}
                >
                   {s.label}
                </button>
              );
            })}
          </div>

          {/* Search input */}
          <div style={{ display: "flex", gap: 10 }}>
            <div style={{
              flex: 1, display: "flex", alignItems: "center", gap: 10,
              background: "#f9fafb", border: "1.5px solid #e5e7eb",
              borderRadius: 10, padding: "0 16px",
            }}>
              <Ico.search />
              <input
                value={searchInput}
                onChange={e => setSearchInput(e.target.value)}
                placeholder={`Anahtar kelime veya sektör yazın (örn: ${selectedSector.toLowerCase()}, kira araba, diş hekimi...)`}
                style={{ background: "none", border: "none", outline: "none", color: "#111827", fontSize: 14, flex: 1, padding: "12px 0" }}
                onKeyDown={e => e.key === "Enter" && handleSearch()}
              />
              {searchInput && <button onClick={() => setSearchInput("")} style={{ background: "none", border: "none", cursor: "pointer", color: "#9ca3af", fontSize: 18, lineHeight: 1 }}>×</button>}
            </div>
            <button
              onClick={handleSearch}
              style={{
                padding: "12px 28px", borderRadius: 10, border: "none", cursor: "pointer",
                background: "#0F1F4B", color: "#fff", fontWeight: 700, fontSize: 15,
                display: "flex", alignItems: "center", gap: 8, letterSpacing: "-0.01em",
                transition: "background .15s"
              }}
              onMouseEnter={e => (e.currentTarget.style.background = "#162457")}
              onMouseLeave={e => (e.currentTarget.style.background = "#0F1F4B")}
            >
              <Ico.search /> Analiz Et
            </button>
          </div>
        </div>

        {/* Loading */}
        {loading && (
          <div style={{ padding: "60px 0", textAlign: "center" }}>
            <div style={{ width: 36, height: 36, border: "3px solid #e5e7eb", borderTop: "3px solid #0F1F4B", borderRadius: "50%", animation: "spin .8s linear infinite", margin: "0 auto 14px" }} />
            <div style={{ color: "#9ca3af", fontSize: 14 }}>
              <strong style={{ color: "#0F1F4B" }}>{searchInput || selectedSector}</strong> için anahtar kelimeler analiz ediliyor…
            </div>
          </div>
        )}

        {/* Results */}
        {hasSearched && !loading && (
          <div className="fade-in" style={{ paddingBottom: 48 }}>
            {/* View navigation */}
            <div style={{ display: "flex", alignItems: "center", marginBottom: 20, borderBottom: "1px solid #e5e7eb" }}>
              {NAV_ITEMS.map(item => (
                <button
                  key={item.key}
                  onClick={() => setActiveView(item.key)}
                  style={{
                    padding: "10px 20px", border: "none", cursor: "pointer", background: "transparent",
                    color: activeView === item.key ? "#0F1F4B" : "#9ca3af",
                    fontSize: 14, fontWeight: activeView === item.key ? 700 : 400,
                    borderBottom: activeView === item.key ? "2px solid #F5B800" : "2px solid transparent",
                    marginBottom: -1, transition: "all .15s"
                  }}
                >
                  {item.label}
                </button>
              ))}
              <div style={{ marginLeft: "auto", display: "flex", alignItems: "center", gap: 8, paddingBottom: 2 }}>
                <span style={{ fontSize: 12, color: "#9ca3af" }}>
                  Sektör: <strong style={{ color: "#0F1F4B" }}>{activeSector}</strong>
                  {activeKeyword && activeKeyword !== activeSector && (
                    <> · Kelime: <strong style={{ color: "#0F1F4B" }}>{activeKeyword}</strong></>
                  )}
                </span>
              </div>
            </div>

            {activeView === "overview" && (
             <OverviewPage 
               sector={activeSector} 
               keyword={activeKeyword} 
               onViewReport={handleViewReport}
               data={realData} // Çektiğimiz veriyi iletiyoruz
  />
             )}
            {activeView === "suggestions" && (
              <SuggestionsPage
                sector={activeSector}
                defaultTab={suggestionsTab}
                onAddToManager={addToManager}
                managerKeywords={kmKeywords}
                data={realData} // <-- EKSİK OLAN SATIR BURASI!
              />
            )}
            {activeView === "serp" && (
              <SerpPage sector={activeSector} keyword={activeKeyword} />
            )}
          </div>
        )}

        {/* Empty state */}
        {!hasSearched && !loading && (
          <div style={{ padding: "60px 0 80px", textAlign: "center", color: "#9ca3af" }}>
            <div style={{ fontSize: 52, marginBottom: 16 }}>🔍</div>
            <div style={{ fontSize: 15, color: "#374151", fontWeight: 600 }}>Sektör seçin ve Analiz Et'e tıklayın</div>
            <div style={{ fontSize: 13, marginTop: 8 }}>Mantıksız kelimeler otomatik filtrelenir, sadece sektörünüze uygun kelimeler gösterilir</div>
          </div>
        )}
      </div>
    </div>
  );
}