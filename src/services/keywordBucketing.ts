// src/services/keywordBucketing.ts
//
// API'den dönen düz anahtar kelime listesini UI'daki 4 sekmeye (TabType) dağıtır.
// Tamamen string/istatistik tabanlıdır, LLM kullanılmaz.
//
// Öncelik sırası (bir kelime yalnızca 1 sekmeye düşer):
//   1) Soru kalıbına uyuyorsa           -> "questions"
//   2) Arama hacmi düşükse              -> "low_volume"
//   3) Kök kelimeye kelime bazında çok benziyorsa -> "similar"
//   4) Aksi halde                       -> "related"

import type { TabType } from "../data/mockKeywords";
import type { KeywordMetrics } from "./keywordScoring";

const BUCKETING_CONFIG = {
  LOW_VOLUME_MAX: 500, // Bu hacmin altındaki kelimeler "uzun kuyruk / düşük hacim" sayılır
  SIMILARITY_THRESHOLD: 0.34, // Jaccard benzerliği bu değerin üstündeyse "similar"
};

// Türkçe soru kalıpları: soru eki (mi/mı/mu/mü, ayrık veya bitişik), soru zamirleri, "?" karakteri
const QUESTION_PATTERNS: RegExp[] = [
  /\?\s*$/,
  /\b(nasıl|neden|niçin|niye|ne zaman|nerede|nereden|nereye|kaç|kaça|kaçtan|hangi|kim|kimin|kime)\b/i,
  /\b(mi|mı|mu|mü|midir|mıdır|mudur|müdür)\b\s*$/i,
];

function isQuestion(keyword: string): boolean {
  return QUESTION_PATTERNS.some((p) => p.test(keyword.trim()));
}

function tokenize(text: string): Set<string> {
  return new Set(
    text
      .toLowerCase()
      .normalize("NFKD")
      .replace(/[^\p{L}\p{N}\s]/gu, " ")
      .split(/\s+/)
      .filter(Boolean)
  );
}

/** Jaccard benzerliği: kesişim / birleşim. 0 (alakasız) - 1 (aynı kelime seti) arası. */
function jaccardSimilarity(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 || b.size === 0) return 0;
  let intersection = 0;
  for (const tok of a) if (b.has(tok)) intersection++;
  const union = a.size + b.size - intersection;
  return union === 0 ? 0 : intersection / union;
}

export function bucketizeKeywords(
  keywords: KeywordMetrics[],
  seedKeyword: string
): Record<TabType, KeywordMetrics[]> {
  const seedTokens = tokenize(seedKeyword);

  const buckets: Record<TabType, KeywordMetrics[]> = {
    similar: [],
    related: [],
    questions: [],
    low_volume: [],
  };

  for (const kw of keywords) {
    if (isQuestion(kw.keyword)) {
      buckets.questions.push(kw);
      continue;
    }

    if (kw.searchVolume < BUCKETING_CONFIG.LOW_VOLUME_MAX) {
      buckets.low_volume.push(kw);
      continue;
    }

    const similarity = jaccardSimilarity(seedTokens, tokenize(kw.keyword));
    if (similarity >= BUCKETING_CONFIG.SIMILARITY_THRESHOLD) {
      buckets.similar.push(kw);
    } else {
      buckets.related.push(kw);
    }
  }

  return buckets;
}
