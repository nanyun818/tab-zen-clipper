export type ExportTemplate = "obsidian" | "notion" | "minimal";

export type FilenamePattern = "date-slug" | "slug" | "domain-slug";

export type ClipMode = "article" | "selection";

export interface HeadingItem {
  level: number;
  text: string;
}

export interface ClipStats {
  originalChars: number;
  cleanedChars: number;
  noiseRemovedPct: number;
  removedNodesCount: number;
  codeBlockCount: number;
  imageCount: number;
  tableCount: number;
  wordCount: number;
  readingTimeMin: number;
  codeLanguages: string[];
}

export interface PageMetadata {
  title: string;
  url: string;
  canonicalUrl: string;
  domain: string;
  author: string;
  siteName: string;
  publishedAt: string;
  description: string;
}

export interface ClipOptions {
  mode: ClipMode;
  template: ExportTemplate;
  includeFrontmatter: boolean;
  includeImages: boolean;
  preserveLinks: boolean;
  stripNoise: boolean;
  customExcludeSelectors: string[];
}

export interface ClipResult {
  metadata: PageMetadata;
  cleanedHtml: string;
  markdownBody: string;
  fullMarkdown: string;
  headings: HeadingItem[];
  stats: ClipStats;
  suggestedTags: string[];
}

export interface SavedClip {
  id: string;
  title: string;
  url: string;
  domain: string;
  author: string;
  siteName: string;
  publishedAt: string;
  clippedAt: string;
  tags: string[];
  notes: string;
  template: ExportTemplate;
  markdownBody: string;
  fullMarkdown: string;
  wordCount: number;
  readingTimeMin: number;
  codeLanguages: string[];
  headings: HeadingItem[];
}

export interface ClipperSettings {
  defaultTemplate: ExportTemplate;
  filenamePattern: FilenamePattern;
  includeFrontmatter: boolean;
  includeImages: boolean;
  preserveLinks: boolean;
  stripNoise: boolean;
  customExcludeSelectors: string[];
  theme: "light" | "dark";
}

export interface RawPageCapture {
  title: string;
  url: string;
  html: string;
  selectionHtml: string;
  capturedAt: string;
}

export interface SearchHit {
  clip: SavedClip;
  score: number;
  snippet: string;
  matchedTerms: string[];
}

export interface DemoArticle {
  id: string;
  label: string;
  badge: string;
  url: string;
  description: string;
  html: string;
}
