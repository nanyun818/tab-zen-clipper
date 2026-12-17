import type { SavedClip, SearchHit } from "../types/clipper";

/**
 * Tokenizes both Latin/alphanumeric words and CJK characters (unigrams + bigrams)
 * so English & Chinese technical clips are searchable offline with zero server dependencies.
 */
export function tokenizeText(input: string): string[] {
  const lower = input.toLowerCase();
  const tokens: string[] = [];

  // 1. Latin / numeric / code identifiers (e.g. async, rust, katex, v3)
  const latinMatches = lower.match(/[a-z0-9][a-z0-9._+-]*/g) || [];
  for (const m of latinMatches) {
    if (m.length >= 2 || /^\d+$/.test(m)) {
      tokens.push(m);
    }
  }

  // 2. CJK runs -> unigrams + bigrams for accurate Chinese/Japanese matching
  const cjkRuns = lower.match(/[\u4e00-\u9fff\u3040-\u30ff\uac00-\ud7af]+/g) || [];
  for (const run of cjkRuns) {
    for (let i = 0; i < run.length; i++) {
      tokens.push(run[i]);
      if (i + 1 < run.length) {
        tokens.push(run.slice(i, i + 2));
      }
    }
  }

  return tokens;
}

function buildSnippet(clip: SavedClip, queryTerms: string[]): string {
  const plain = clip.markdownBody
    .replace(/```[\s\S]*?```/g, " [code] ")
    .replace(/[#>*_`[\]()]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (!plain) return clip.url;
  if (queryTerms.length === 0) {
    return plain.length > 150 ? `${plain.slice(0, 150).trim()}…` : plain;
  }

  const lower = plain.toLowerCase();
  let bestIdx = -1;
  for (const term of queryTerms) {
    const idx = lower.indexOf(term);
    if (idx !== -1 && (bestIdx === -1 || idx < bestIdx)) {
      bestIdx = idx;
    }
  }

  if (bestIdx === -1) {
    return plain.length > 150 ? `${plain.slice(0, 150).trim()}…` : plain;
  }

  const start = Math.max(0, bestIdx - 48);
  const end = Math.min(plain.length, bestIdx + 115);
  const prefix = start > 0 ? "…" : "";
  const suffix = end < plain.length ? "…" : "";
  return `${prefix}${plain.slice(start, end).trim()}${suffix}`;
}

export interface SearchFilter {
  query?: string;
  tag?: string;
  domain?: string;
  sortBy?: "relevance" | "newest" | "reading-time";
}

export function searchClips(clips: SavedClip[], filter: SearchFilter = {}): SearchHit[] {
  const { query = "", tag = "", domain = "", sortBy = "relevance" } = filter;

  const filtered = clips.filter((clip) => {
    if (tag && !clip.tags.includes(tag)) return false;
    if (domain && clip.domain !== domain) return false;
    return true;
  });

  const rawQuery = query.trim().toLowerCase();
  const queryTerms = Array.from(new Set(tokenizeText(rawQuery)));

  if (!rawQuery || queryTerms.length === 0) {
    const hits = filtered.map((clip) => ({
      clip,
      score: 1,
      snippet: buildSnippet(clip, []),
      matchedTerms: [],
    }));
    return sortHits(hits, sortBy === "relevance" ? "newest" : sortBy);
  }

  // Compute document frequency across corpus for BM25-like IDF weighting
  const docCount = Math.max(1, filtered.length);
  const docFreq = new Map<string, number>();

  const tokenizedDocs = filtered.map((clip) => {
    const titleTokens = tokenizeText(clip.title);
    const tagTokens = tokenizeText(clip.tags.join(" "));
    const domainTokens = tokenizeText(clip.domain);
    const bodyTokens = tokenizeText(`${clip.markdownBody} ${clip.notes}`);
    const uniqueSet = new Set([...titleTokens, ...tagTokens, ...domainTokens, ...bodyTokens]);
    for (const term of queryTerms) {
      if (uniqueSet.has(term)) {
        docFreq.set(term, (docFreq.get(term) || 0) + 1);
      }
    }
    return { clip, titleTokens, tagTokens, domainTokens, bodyTokens };
  });

  const hits: SearchHit[] = [];

  for (const doc of tokenizedDocs) {
    let score = 0;
    const matched = new Set<string>();

    // Exact phrase boost
    if (doc.clip.title.toLowerCase().includes(rawQuery)) {
      score += 14;
    } else if (doc.clip.markdownBody.toLowerCase().includes(rawQuery)) {
      score += 6;
    }

    for (const term of queryTerms) {
      const df = docFreq.get(term) || 0;
      const idf = Math.log(1 + (docCount - df + 0.5) / (df + 0.5));

      const titleHits = doc.titleTokens.filter((t) => t === term || t.startsWith(term)).length;
      const tagHits = doc.tagTokens.filter((t) => t === term).length;
      const domainHits = doc.domainTokens.filter((t) => t === term).length;
      const bodyHits = doc.bodyTokens.filter((t) => t === term).length;

      const weightedTf = titleHits * 4.5 + tagHits * 3.5 + domainHits * 2.0 + Math.min(bodyHits, 12) * 1.0;
      if (weightedTf > 0) {
        matched.add(term);
        // BM25-inspired saturation
        const sat = (weightedTf * 2.2) / (weightedTf + 1.2);
        score += sat * (idf + 0.6);
      }
    }

    if (score > 0) {
      hits.push({
        clip: doc.clip,
        score: Number(score.toFixed(3)),
        snippet: buildSnippet(doc.clip, Array.from(matched)),
        matchedTerms: Array.from(matched),
      });
    }
  }

  return sortHits(hits, sortBy);
}

function sortHits(hits: SearchHit[], sortBy: "relevance" | "newest" | "reading-time"): SearchHit[] {
  const copy = [...hits];
  if (sortBy === "newest") {
    copy.sort((a, b) => b.clip.clippedAt.localeCompare(a.clip.clippedAt));
  } else if (sortBy === "reading-time") {
    copy.sort((a, b) => b.clip.readingTimeMin - a.clip.readingTimeMin);
  } else {
    copy.sort((a, b) => b.score - a.score || b.clip.clippedAt.localeCompare(a.clip.clippedAt));
  }
  return copy;
}

export function collectVaultFacets(clips: SavedClip[]): {
  tags: Array<{ name: string; count: number }>;
  domains: Array<{ name: string; count: number }>;
} {
  const tagMap = new Map<string, number>();
  const domainMap = new Map<string, number>();

  for (const clip of clips) {
    domainMap.set(clip.domain, (domainMap.get(clip.domain) || 0) + 1);
    for (const t of clip.tags) {
      tagMap.set(t, (tagMap.get(t) || 0) + 1);
    }
  }

  const tags = Array.from(tagMap.entries())
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));

  const domains = Array.from(domainMap.entries())
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));

  return { tags, domains };
}
