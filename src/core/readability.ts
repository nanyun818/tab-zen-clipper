import type { ClipMode, ClipStats, HeadingItem, PageMetadata } from "../types/clipper";

export interface ReadabilityInput {
  html: string;
  url: string;
  mode?: ClipMode;
  stripNoise?: boolean;
  customExcludeSelectors?: string[];
}

export interface ReadabilityOutput {
  metadata: PageMetadata;
  cleanedHtml: string;
  headings: HeadingItem[];
  stats: Omit<ClipStats, "codeLanguages">;
}

const ALWAYS_REMOVE_TAGS = [
  "script",
  "style",
  "noscript",
  "template",
  "iframe",
  "object",
  "embed",
  "canvas",
  "link",
  "meta",
];

const NOISE_STRUCTURAL_SELECTORS = [
  "nav",
  "footer",
  "aside",
  "form",
  "[role='navigation']",
  "[role='banner']",
  "[role='contentinfo']",
  "[role='complementary']",
  "[role='search']",
  "[aria-hidden='true']",
  ".cookie-banner",
  ".cookie-consent",
  ".newsletter-box",
  ".share-buttons",
  ".social-share",
  ".related-posts",
  ".advertisement",
  ".ad-slot",
  ".sponsored",
  ".toc-sidebar",
  ".copy-button",
  ".copy-code-btn",
  "button.copy",
];

const NEGATIVE_CLASS_ID_RE =
  /\b(cookie|consent|advert|adsense|ad-slot|sponsor|promo|newsletter|subscribe|sidebar|share-bar|social-share|comment-list|comments|disqus|related-posts|recommended|popup|modal-backdrop|paywall|breadcrumb|site-header|site-footer|navbar|topbar)\b/i;

const POSITIVE_CLASS_ID_RE =
  /\b(article|content|entry|post|markdown|prose|docs|documentation|readme|main|story|body|blog-post|tutorial)\b/i;

const PROTECT_TAG_RE = /^(ARTICLE|MAIN|BODY|HTML|PRE|CODE|TABLE|BLOCKQUOTE)$/;

export function extractDomain(rawUrl: string): string {
  try {
    const parsed = new URL(rawUrl);
    return parsed.hostname.replace(/^www\./i, "");
  } catch {
    return "local-file";
  }
}

export function resolveAbsoluteUrl(href: string, baseUrl: string): string {
  const trimmed = href.trim();
  if (!trimmed) return "";
  if (/^(#|mailto:|tel:|javascript:|data:)/i.test(trimmed)) {
    return trimmed;
  }
  try {
    return new URL(trimmed, baseUrl).toString();
  } catch {
    return trimmed;
  }
}

function getMetaContent(doc: Document, selectors: string[]): string {
  for (const sel of selectors) {
    const el = doc.querySelector(sel);
    const val = el?.getAttribute("content")?.trim() || el?.textContent?.trim();
    if (val) return val;
  }
  return "";
}

export function extractMetadata(doc: Document, fallbackUrl: string): PageMetadata {
  const canonicalEl = doc.querySelector("link[rel='canonical']");
  const canonicalHref = canonicalEl?.getAttribute("href")?.trim() || "";
  const canonicalUrl = canonicalHref ? resolveAbsoluteUrl(canonicalHref, fallbackUrl) : fallbackUrl;

  const h1Text = doc.querySelector("article h1, main h1, h1")?.textContent?.trim() || "";
  const ogTitle = getMetaContent(doc, [
    "meta[property='og:title']",
    "meta[name='twitter:title']",
  ]);
  const docTitle = doc.title?.trim() || "";
  const rawTitle = ogTitle || h1Text || docTitle || "Untitled Clip";
  const cleanedTitle = rawTitle.replace(/\s+[|—–-]\s+[^|—–-]{2,40}$/, "").trim() || rawTitle;

  const author = getMetaContent(doc, [
    "meta[name='author']",
    "meta[property='article:author']",
    "meta[name='twitter:creator']",
    "[rel='author']",
    ".author-name",
    ".byline",
  ]);

  const siteName =
    getMetaContent(doc, ["meta[property='og:site_name']", "meta[name='application-name']"]) ||
    extractDomain(canonicalUrl || fallbackUrl);

  const publishedAt =
    getMetaContent(doc, [
      "meta[property='article:published_time']",
      "meta[name='date']",
      "meta[name='publish-date']",
      "time[datetime]",
    ]) ||
    doc.querySelector("time[datetime]")?.getAttribute("datetime")?.trim() ||
    "";

  const description = getMetaContent(doc, [
    "meta[name='description']",
    "meta[property='og:description']",
    "meta[name='twitter:description']",
  ]);

  return {
    title: cleanedTitle,
    url: fallbackUrl,
    canonicalUrl: canonicalUrl || fallbackUrl,
    domain: extractDomain(canonicalUrl || fallbackUrl),
    author,
    siteName,
    publishedAt: publishedAt ? publishedAt.slice(0, 10) : "",
    description,
  };
}

function getLinkDensity(el: Element): number {
  const totalText = (el.textContent || "").trim().length;
  if (totalText === 0) return 0;
  let linkText = 0;
  el.querySelectorAll("a").forEach((a) => {
    linkText += (a.textContent || "").trim().length;
  });
  return linkText / totalText;
}

function scoreCandidate(el: Element): number {
  const text = (el.textContent || "").trim();
  if (text.length < 80) return -100;

  let score = 0;
  const tag = el.tagName.toUpperCase();
  if (tag === "ARTICLE") score += 35;
  else if (tag === "MAIN") score += 28;
  else if (tag === "SECTION") score += 10;
  else if (tag === "DIV") score += 5;

  const sig = `${el.className || ""} ${el.id || ""}`;
  if (POSITIVE_CLASS_ID_RE.test(sig)) score += 25;
  if (NEGATIVE_CLASS_ID_RE.test(sig)) score -= 35;

  const paragraphs = el.querySelectorAll("p");
  let pTextLen = 0;
  paragraphs.forEach((p) => {
    const pt = (p.textContent || "").trim();
    if (pt.length >= 25) {
      pTextLen += pt.length;
      score += Math.min(8, Math.floor(pt.length / 45));
    }
  });

  const codeBlocks = el.querySelectorAll("pre").length;
  const tables = el.querySelectorAll("table").length;
  const headings = el.querySelectorAll("h1, h2, h3").length;
  const listItems = el.querySelectorAll("li").length;

  score += codeBlocks * 18;
  score += tables * 14;
  score += Math.min(headings, 8) * 6;
  score += Math.min(listItems, 12) * 2;
  score += Math.min(40, Math.floor(text.length / 120));

  // Penalize overly broad wrappers that contain multiple unrelated sections when a tighter container exists
  if (el.tagName.toUpperCase() === "BODY") {
    score -= 18;
  }

  const density = getLinkDensity(el);
  if (density > 0.55) {
    score -= 55;
  } else if (density > 0.35 && pTextLen < 200) {
    score -= 25;
  }

  return score;
}

function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  const cjkChars = (trimmed.match(/[\u4e00-\u9fff\u3040-\u30ff\uac00-\ud7af]/g) || []).length;
  const latinWords = trimmed
    .replace(/[\u4e00-\u9fff\u3040-\u30ff\uac00-\ud7af]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length > 0).length;
  return cjkChars + latinWords;
}

function resolveUrlsInContainer(container: Element, baseUrl: string): void {
  container.querySelectorAll("a[href]").forEach((anchor) => {
    const href = anchor.getAttribute("href") || "";
    const resolved = resolveAbsoluteUrl(href, baseUrl);
    if (resolved) {
      anchor.setAttribute("href", resolved);
    }
  });

  container.querySelectorAll("img").forEach((img) => {
    const rawSrc =
      img.getAttribute("data-src") ||
      img.getAttribute("data-original") ||
      img.getAttribute("data-lazy-src") ||
      img.getAttribute("src") ||
      "";
    const resolved = resolveAbsoluteUrl(rawSrc, baseUrl);
    if (resolved) {
      img.setAttribute("src", resolved);
    }
  });
}

function pruneNoise(root: Element, customExcludeSelectors: string[]): number {
  let removed = 0;

  // 1. Always remove executable/hidden non-content tags
  for (const tag of ALWAYS_REMOVE_TAGS) {
    root.querySelectorAll(tag).forEach((node) => {
      // Preserve math/tex script tags for KaTeX/MathJax conversion
      if (tag === "script" && (node.getAttribute("type") || "").startsWith("math/tex")) {
        return;
      }
      node.remove();
      removed++;
    });
  }

  // 2. Remove structural chrome and noise selectors
  for (const sel of [...NOISE_STRUCTURAL_SELECTORS, ...customExcludeSelectors]) {
    const trimmed = sel.trim();
    if (!trimmed) continue;
    try {
      root.querySelectorAll(trimmed).forEach((node) => {
        if (node === root) return;
        node.remove();
        removed++;
      });
    } catch {
      // Ignore malformed user CSS selectors safely
    }
  }

  // 3. Heuristic class/id noise pruning while protecting main/article/code blocks
  const allElements = Array.from(root.querySelectorAll("*"));
  for (const el of allElements) {
    if (!el.isConnected || el === root) continue;
    if (PROTECT_TAG_RE.test(el.tagName.toUpperCase())) continue;
    // Keep math annotations/containers intact
    if (el.closest(".katex, .MathJax, math")) continue;

    const sig = `${typeof el.className === "string" ? el.className : ""} ${el.id || ""}`;
    if (NEGATIVE_CLASS_ID_RE.test(sig) && !POSITIVE_CLASS_ID_RE.test(sig)) {
      el.remove();
      removed++;
    }
  }

  return removed;
}

export function extractReadableContent(input: ReadabilityInput): ReadabilityOutput {
  const {
    html,
    url,
    mode = "article",
    stripNoise = true,
    customExcludeSelectors = [],
  } = input;

  const parser = new DOMParser();
  const doc = parser.parseFromString(html || "<div></div>", "text/html");
  const metadata = extractMetadata(doc, url);
  const originalChars = (doc.body?.textContent || html || "").trim().length;

  const workBody = doc.body || doc.documentElement;
  let removedNodesCount = 0;

  if (stripNoise) {
    removedNodesCount += pruneNoise(workBody, customExcludeSelectors);
  } else {
    // Still strip script/style tags so raw JS/CSS never leaks into Markdown
    for (const tag of ["script", "style", "noscript"]) {
      workBody.querySelectorAll(tag).forEach((node) => {
        if (tag === "script" && (node.getAttribute("type") || "").startsWith("math/tex")) return;
        node.remove();
        removedNodesCount++;
      });
    }
  }

  let selectedContainer: Element = workBody;

  if (mode === "article" && stripNoise) {
    const candidates = Array.from(
      workBody.querySelectorAll("article, main, [role='main'], section, div")
    );
    let bestEl: Element = workBody;
    let bestScore = scoreCandidate(workBody);

    for (const cand of candidates) {
      const s = scoreCandidate(cand);
      if (s > bestScore) {
        bestScore = s;
        bestEl = cand;
      }
    }
    selectedContainer = bestEl;
  }

  const clone = selectedContainer.cloneNode(true) as Element;

  // Remove duplicate leading H1 if it matches the extracted title
  const firstH1 = clone.querySelector("h1");
  if (firstH1) {
    const h1Clean = (firstH1.textContent || "").trim().toLowerCase();
    const titleClean = metadata.title.trim().toLowerCase();
    if (h1Clean && (h1Clean === titleClean || titleClean.startsWith(h1Clean))) {
      firstH1.remove();
    }
  }

  resolveUrlsInContainer(clone, metadata.canonicalUrl || url);

  const headings: HeadingItem[] = [];
  clone.querySelectorAll("h1, h2, h3, h4").forEach((h) => {
    const text = (h.textContent || "").replace(/\s+/g, " ").trim();
    if (text) {
      headings.push({
        level: Number(h.tagName.slice(1)),
        text,
      });
    }
  });

  const cleanedText = (clone.textContent || "").replace(/\s+/g, " ").trim();
  const cleanedChars = cleanedText.length;
  const noiseRemovedPct =
    originalChars > 0
      ? Math.max(0, Math.min(99, Math.round(((originalChars - cleanedChars) / originalChars) * 100)))
      : 0;

  const wordCount = countWords(cleanedText);
  const readingTimeMin = Math.max(1, Math.ceil(wordCount / 220));

  return {
    metadata,
    cleanedHtml: clone.innerHTML,
    headings,
    stats: {
      originalChars,
      cleanedChars,
      noiseRemovedPct,
      removedNodesCount,
      codeBlockCount: clone.querySelectorAll("pre").length,
      imageCount: clone.querySelectorAll("img").length,
      tableCount: clone.querySelectorAll("table").length,
      wordCount,
      readingTimeMin,
    },
  };
}
