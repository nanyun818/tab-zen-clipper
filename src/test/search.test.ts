import { describe, expect, it } from "vitest";
import { createStarterClips, DEMO_ARTICLES } from "../core/demos";
import { clipHtmlToMarkdown } from "../core/markdown";
import { collectVaultFacets, searchClips, tokenizeText } from "../core/search";
import type { SavedClip } from "../types/clipper";

function makeZhClip(): SavedClip {
  const zh = DEMO_ARTICLES[3];
  const res = clipHtmlToMarkdown(zh.html, zh.url, {
    mode: "article",
    template: "obsidian",
    includeFrontmatter: true,
    includeImages: true,
    preserveLinks: true,
    stripNoise: true,
    customExcludeSelectors: [],
  });
  return {
    id: "zh-arch",
    title: res.metadata.title,
    url: res.metadata.canonicalUrl,
    domain: res.metadata.domain,
    author: res.metadata.author,
    siteName: res.metadata.siteName,
    publishedAt: res.metadata.publishedAt,
    clippedAt: "2026-12-17T08:00:00.000Z",
    tags: res.suggestedTags,
    notes: "",
    template: "obsidian",
    markdownBody: res.markdownBody,
    fullMarkdown: res.fullMarkdown,
    wordCount: res.stats.wordCount,
    readingTimeMin: res.stats.readingTimeMin,
    codeLanguages: res.stats.codeLanguages,
    headings: res.headings,
  };
}

describe("local full-text search engine", () => {
  it("tokenizes both English identifiers and CJK unigrams/bigrams", () => {
    const tokens = tokenizeText("Tokio 全文检索 BM25");
    expect(tokens).toContain("tokio");
    expect(tokens).toContain("bm25");
    expect(tokens).toContain("全文");
    expect(tokens).toContain("检索");
  });

  it("ranks exact title & code matches above tangential body hits", () => {
    const clips = [...createStarterClips(), makeZhClip()];
    const rustHits = searchClips(clips, { query: "tokio shutdown" });

    expect(rustHits.length).toBeGreaterThanOrEqual(1);
    expect(rustHits[0].clip.id).toBe("starter-rust-tokio-graceful");
    expect(rustHits[0].score).toBeGreaterThan(5);

    const zhHits = searchClips(clips, { query: "全文检索" });
    expect(zhHits.length).toBe(1);
    expect(zhHits[0].clip.id).toBe("zh-arch");
  });

  it("filters by tag and domain and collects accurate vault facets", () => {
    const clips = createStarterClips();
    const facets = collectVaultFacets(clips);

    expect(facets.domains.map((d) => d.name)).toContain("systems.dev");
    expect(facets.tags.some((t) => t.name === "rust")).toBe(true);

    const domainFiltered = searchClips(clips, { domain: "mlnotes.org" });
    expect(domainFiltered).toHaveLength(1);
    expect(domainFiltered[0].clip.title).toContain("RoPE");
  });
});
