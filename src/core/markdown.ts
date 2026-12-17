import TurndownService from "turndown";
import type {
  ClipOptions,
  ClipResult,
  ExportTemplate,
  PageMetadata,
} from "../types/clipper";
import { extractReadableContent } from "./readability";

const LANG_ALIASES: Record<string, string> = {
  js: "javascript",
  jsx: "jsx",
  ts: "typescript",
  tsx: "tsx",
  py: "python",
  rb: "ruby",
  rs: "rust",
  sh: "bash",
  shell: "bash",
  zsh: "bash",
  yml: "yaml",
  md: "markdown",
  "c++": "cpp",
  "c#": "csharp",
  cs: "csharp",
  golang: "go",
  dockerfile: "docker",
  plaintext: "text",
  plain: "text",
};

const CALLOUT_KIND_MAP: Record<string, string> = {
  note: "NOTE",
  info: "NOTE",
  tip: "TIP",
  hint: "TIP",
  important: "IMPORTANT",
  warning: "WARNING",
  warn: "WARNING",
  caution: "CAUTION",
  danger: "CAUTION",
};

export function normalizeLanguage(raw: string): string {
  const cleaned = raw.trim().toLowerCase().replace(/^language-|^lang-|^highlight-source-|^hljs-|^brush:/, "");
  const token = cleaned.split(/[\s,;:/]+/)[0] || "";
  if (!token || token === "hljs" || token === "highlight" || token === "code" || token === "pre") {
    return "";
  }
  return LANG_ALIASES[token] || token;
}

export function detectCodeLanguage(preEl: Element): string {
  const codeEl = preEl.querySelector("code");
  const candidates = [
    codeEl?.getAttribute("data-language"),
    codeEl?.getAttribute("data-lang"),
    preEl.getAttribute("data-language"),
    preEl.getAttribute("data-lang"),
    preEl.parentElement?.getAttribute("data-language"),
    preEl.parentElement?.getAttribute("data-lang"),
  ].filter(Boolean) as string[];

  for (const attr of candidates) {
    const normalized = normalizeLanguage(attr);
    if (normalized) return normalized;
  }

  const classSources = [
    codeEl?.className || "",
    preEl.className || "",
    preEl.parentElement?.className || "",
  ].join(" ");

  const patterns = [
    /(?:language|lang)-([a-z0-9#+-]+)/i,
    /highlight-source-([a-z0-9#+-]+)/i,
    /brush:\s*([a-z0-9#+-]+)/i,
    /\bhljs\s+([a-z0-9#+-]+)/i,
  ];

  for (const pat of patterns) {
    const match = classSources.match(pat);
    if (match?.[1]) {
      const normalized = normalizeLanguage(match[1]);
      if (normalized) return normalized;
    }
  }

  return "";
}

function extractCleanCodeText(preEl: Element): string {
  const clone = preEl.cloneNode(true) as Element;
  clone
    .querySelectorAll("button, .copy-btn, .copy-code, .line-number, .hljs-ln-numbers, td.blob-num")
    .forEach((el) => el.remove());

  const codeEl = clone.querySelector("code");
  const raw = (codeEl ? codeEl.textContent : clone.textContent) || "";
  return raw.replace(/\r\n/g, "\n").replace(/^\n+|\n+$/g, "");
}

function formatTableToGfm(tableEl: HTMLTableElement): string {
  const rows = Array.from(tableEl.querySelectorAll("tr"));
  if (rows.length === 0) return "";

  const matrix: string[][] = [];
  for (const row of rows) {
    const cells = Array.from(row.querySelectorAll("th, td")).map((cell) =>
      (cell.textContent || "")
        .replace(/\r?\n+/g, " ")
        .replace(/\s+/g, " ")
        .replace(/\|/g, "\\|")
        .trim()
    );
    if (cells.length > 0) {
      matrix.push(cells);
    }
  }

  if (matrix.length === 0) return "";
  const colCount = Math.max(...matrix.map((r) => r.length));
  const padded = matrix.map((r) => {
    const next = [...r];
    while (next.length < colCount) next.push("");
    return next;
  });

  const header = padded[0];
  const divider = header.map(() => "---");
  const body = padded.slice(1);

  const lines = [
    `| ${header.join(" | ")} |`,
    `| ${divider.join(" | ")} |`,
    ...body.map((r) => `| ${r.join(" | ")} |`),
  ];
  return `\n\n${lines.join("\n")}\n\n`;
}

function escapeYamlString(value: string): string {
  const clean = value.replace(/\r?\n/g, " ").trim();
  if (!clean) return '""';
  if (/[:#[\]{}&*!|>'"%@`,-]/.test(clean) || /^\s|\s$/.test(clean)) {
    return JSON.stringify(clean);
  }
  return clean;
}

export function buildFormattedMarkdown(params: {
  metadata: PageMetadata;
  markdownBody: string;
  tags: string[];
  readingTimeMin: number;
  template: ExportTemplate;
  includeFrontmatter: boolean;
  clippedAt?: string;
}): string {
  const {
    metadata,
    markdownBody,
    tags,
    readingTimeMin,
    template,
    includeFrontmatter,
    clippedAt = new Date().toISOString().slice(0, 10),
  } = params;

  const cleanBody = markdownBody.trim();
  const titleLine = `# ${metadata.title}`;

  if (template === "minimal") {
    const sourceLine = metadata.canonicalUrl ? `> Source: ${metadata.canonicalUrl}\n\n` : "";
    return `${titleLine}\n\n${sourceLine}${cleanBody}\n`;
  }

  if (template === "notion") {
    const metaParts = [
      `**Source:** [${metadata.domain}](${metadata.canonicalUrl})`,
      metadata.author ? `**Author:** ${metadata.author}` : "",
      metadata.publishedAt ? `**Published:** ${metadata.publishedAt}` : "",
      `**Clipped:** ${clippedAt}`,
      `**Read:** ~${readingTimeMin} min`,
      tags.length > 0 ? `**Tags:** ${tags.map((t) => `#${t}`).join(" ")}` : "",
    ].filter(Boolean);
    return `${titleLine}\n\n> ${metaParts.join(" · ")}\n\n---\n\n${cleanBody}\n`;
  }

  // Obsidian template (default)
  const frontmatterLines = [
    "---",
    `title: ${escapeYamlString(metadata.title)}`,
    `source: ${escapeYamlString(metadata.canonicalUrl)}`,
    `domain: ${escapeYamlString(metadata.domain)}`,
    ...(metadata.author ? [`author: ${escapeYamlString(metadata.author)}`] : []),
    ...(metadata.publishedAt ? [`published: ${metadata.publishedAt}`] : []),
    `clipped: ${clippedAt}`,
    `reading_time: "${readingTimeMin} min"`,
    "tags:",
    ...(tags.length > 0 ? tags.map((t) => `  - ${t}`) : ["  - web-clip"]),
    "---",
  ];

  if (!includeFrontmatter) {
    return `${titleLine}\n\n${cleanBody}\n`;
  }

  return `${frontmatterLines.join("\n")}\n\n${titleLine}\n\n${cleanBody}\n`;
}

export function suggestTags(metadata: PageMetadata, codeLanguages: string[], headings: string[]): string[] {
  const tags = new Set<string>();

  for (const lang of codeLanguages.slice(0, 3)) {
    if (lang && lang !== "text") tags.add(lang);
  }

  const haystack = `${metadata.title} ${metadata.domain} ${headings.join(" ")}`.toLowerCase();
  const keywordMap: Array<[RegExp, string]> = [
    [/\b(rust|tokio|cargo|borrow checker)\b/, "rust"],
    [/\b(typescript|react|vite|nextjs|frontend)\b/, "frontend"],
    [/\b(python|fastapi|duckdb|pandas)\b/, "python"],
    [/\b(transformer|attention|diffusion|llm|neural|paper|arxiv)\b/, "ai-research"],
    [/\b(architecture|distributed|database|postgres|sqlite|cache|system)\b/, "architecture"],
    [/\b(api|sdk|cli|docs|documentation|guide)\b/, "docs"],
    [/\b(obsidian|markdown|pkm|notes)\b/, "pkm"],
    [/\b(性能|架构|并发|工程|算法|实践)\b/, "engineering"],
  ];

  for (const [re, tag] of keywordMap) {
    if (re.test(haystack)) tags.add(tag);
  }

  if (tags.size === 0) {
    tags.add("web-clip");
    if (metadata.domain && metadata.domain !== "local-file") {
      const rootDomain = metadata.domain.split(".")[0];
      if (rootDomain && rootDomain.length >= 2) tags.add(rootDomain);
    }
  }

  return Array.from(tags).slice(0, 6);
}

export function htmlToCleanMarkdown(
  cleanedHtml: string,
  options: Pick<ClipOptions, "includeImages" | "preserveLinks">
): { markdown: string; codeLanguages: string[] } {
  const detectedLangs = new Set<string>();

  const turndown = new TurndownService({
    headingStyle: "atx",
    hr: "---",
    bulletListMarker: "-",
    codeBlockStyle: "fenced",
    fence: "```",
    emDelimiter: "*",
    strongDelimiter: "**",
  });

  // 1. Smart code blocks with language detection & button/line-number stripping
  turndown.addRule("smartFencedCodeBlock", {
    filter: (node) => node.nodeName === "PRE",
    replacement: (_content, node) => {
      const preEl = node as unknown as Element;
      const lang = detectCodeLanguage(preEl);
      if (lang) detectedLangs.add(lang);
      const code = extractCleanCodeText(preEl);
      if (!code) return "";
      const fence = code.includes("```") ? "````" : "```";
      return `\n\n${fence}${lang}\n${code}\n${fence}\n\n`;
    },
  });

  // 2. KaTeX / MathJax LaTeX preservation
  turndown.addRule("katexAndMath", {
    filter: (node) => {
      if (!(node instanceof Element)) return false;
      if (node.classList.contains("katex-display") || node.classList.contains("katex")) {
        return !node.parentElement?.classList.contains("katex-display");
      }
      if (node.tagName === "SCRIPT" && (node.getAttribute("type") || "").startsWith("math/tex")) {
        return true;
      }
      return false;
    },
    replacement: (_content, node) => {
      const el = node as unknown as Element;
      if (el.tagName === "SCRIPT") {
        const isDisplay = (el.getAttribute("type") || "").includes("mode=display");
        const tex = (el.textContent || "").trim();
        return isDisplay ? `\n\n$$\n${tex}\n$$\n\n` : `$${tex}$`;
      }
      const annotation = el.querySelector("annotation[encoding='application/x-tex']");
      const tex = (annotation?.textContent || el.textContent || "").trim();
      if (!tex) return "";
      const isDisplay = el.classList.contains("katex-display");
      return isDisplay ? `\n\n$$\n${tex}\n$$\n\n` : `$${tex}$`;
    },
  });

  // 3. GFM Tables
  turndown.addRule("gfmTable", {
    filter: (node) => node.nodeName === "TABLE",
    replacement: (_content, node) => formatTableToGfm(node as unknown as HTMLTableElement),
  });

  // 4. Strikethrough
  turndown.addRule("strikethrough", {
    filter: (node) => ["DEL", "S", "STRIKE"].includes(node.nodeName),
    replacement: (content) => (content.trim() ? `~~${content.trim()}~~` : ""),
  });

  // 5. Task list checkboxes
  turndown.addRule("taskListItem", {
    filter: (node) =>
      node.nodeName === "LI" &&
      Boolean((node as unknown as Element).querySelector(":scope > input[type='checkbox']")),
    replacement: (content, node) => {
      const checkbox = (node as unknown as Element).querySelector(
        ":scope > input[type='checkbox']"
      ) as HTMLInputElement | null;
      const checked = checkbox?.checked || checkbox?.hasAttribute("checked");
      const clean = content.replace(/^\s+/, "").trim();
      return `- [${checked ? "x" : " "}] ${clean}\n`;
    },
  });

  // 6. Admonitions / Callouts (GitHub / Docusaurus / Obsidian)
  turndown.addRule("calloutAdmonition", {
    filter: (node) => {
      if (!(node instanceof Element)) return false;
      return (
        node.hasAttribute("data-callout") ||
        node.classList.contains("callout") ||
        node.classList.contains("admonition") ||
        node.classList.contains("markdown-alert")
      );
    },
    replacement: (content, node) => {
      const el = node as unknown as Element;
      const rawKind =
        el.getAttribute("data-callout") ||
        Array.from(el.classList)
          .find((c) => /note|info|tip|hint|important|warning|warn|caution|danger/i.test(c))
          ?.replace(/^markdown-alert-|^admonition-|^callout-/i, "") ||
        "note";
      const kind = CALLOUT_KIND_MAP[rawKind.toLowerCase()] || "NOTE";
      const lines = content
        .trim()
        .split("\n")
        .map((ln) => (ln.trim() ? `> ${ln}` : ">"));
      return `\n\n> [!${kind}]\n${lines.join("\n")}\n\n`;
    },
  });

  // 7. Optional image removal
  if (!options.includeImages) {
    turndown.addRule("stripImages", {
      filter: ["img", "figure"],
      replacement: () => "",
    });
  } else {
    turndown.addRule("cleanImages", {
      filter: "img",
      replacement: (_content, node) => {
        const img = node as unknown as HTMLImageElement;
        const src = img.getAttribute("src") || "";
        if (!src) return "";
        const alt = (img.getAttribute("alt") || "").replace(/\s+/g, " ").trim();
        return `![${alt}](${src})`;
      },
    });
  }

  // 8. Optional link flattening
  if (!options.preserveLinks) {
    turndown.addRule("flattenLinks", {
      filter: "a",
      replacement: (content) => content,
    });
  }

  const rawMarkdown = turndown.turndown(cleanedHtml);
  const normalized = rawMarkdown
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  return {
    markdown: normalized,
    codeLanguages: Array.from(detectedLangs),
  };
}

export function clipHtmlToMarkdown(
  html: string,
  url: string,
  options: ClipOptions,
  overrides?: { title?: string; tags?: string[]; clippedAt?: string }
): ClipResult {
  const readable = extractReadableContent({
    html,
    url,
    mode: options.mode,
    stripNoise: options.stripNoise,
    customExcludeSelectors: options.customExcludeSelectors,
  });

  const metadata: PageMetadata = {
    ...readable.metadata,
    title: overrides?.title?.trim() || readable.metadata.title,
  };

  const { markdown: markdownBody, codeLanguages } = htmlToCleanMarkdown(readable.cleanedHtml, {
    includeImages: options.includeImages,
    preserveLinks: options.preserveLinks,
  });

  const suggestedTags = suggestTags(
    metadata,
    codeLanguages,
    readable.headings.map((h) => h.text)
  );

  const activeTags = overrides?.tags ?? suggestedTags;

  const fullMarkdown = buildFormattedMarkdown({
    metadata,
    markdownBody,
    tags: activeTags,
    readingTimeMin: readable.stats.readingTimeMin,
    template: options.template,
    includeFrontmatter: options.includeFrontmatter,
    clippedAt: overrides?.clippedAt,
  });

  return {
    metadata,
    cleanedHtml: readable.cleanedHtml,
    markdownBody,
    fullMarkdown,
    headings: readable.headings,
    stats: {
      ...readable.stats,
      codeLanguages,
    },
    suggestedTags,
  };
}
