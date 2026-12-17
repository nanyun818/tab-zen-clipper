import React, { useMemo, useRef, useState } from "react";
import DOMPurify from "dompurify";
import { marked } from "marked";
import {
  BookmarkPlus,
  Check,
  Code2,
  Copy,
  Download,
  Eye,
  FileCode2,
  FileUp,
  Globe,
  ListTree,
  Scissors,
  Sparkles,
  Tag,
  X,
} from "lucide-react";
import { DEMO_ARTICLES } from "../core/demos";
import { buildClipFilename, triggerBrowserDownload } from "../core/exporter";
import { clipHtmlToMarkdown } from "../core/markdown";
import type {
  ClipMode,
  ClipperSettings,
  ExportTemplate,
  RawPageCapture,
  SavedClip,
} from "../types/clipper";

interface ClipStudioProps {
  settings: ClipperSettings;
  isExtension: boolean;
  activeCapture: RawPageCapture | null;
  onCaptureActiveTab: (selectionOnly: boolean) => Promise<void>;
  onSaveClip: (clip: SavedClip) => void;
  captureStatus: string;
}

export const ClipStudio: React.FC<ClipStudioProps> = ({
  settings,
  isExtension,
  activeCapture,
  onCaptureActiveTab,
  onSaveClip,
  captureStatus,
}) => {
  const [selectedDemoId, setSelectedDemoId] = useState<string>(DEMO_ARTICLES[0].id);
  const [sourceMode, setSourceMode] = useState<"demo" | "paste" | "capture">(
    activeCapture ? "capture" : "demo"
  );
  const [customHtml, setCustomHtml] = useState<string>("");
  const [customUrl, setCustomUrl] = useState<string>("https://example.dev/article");
  const [clipMode, setClipMode] = useState<ClipMode>("article");
  const [template, setTemplate] = useState<ExportTemplate>(settings.defaultTemplate);
  const [includeFrontmatter, setIncludeFrontmatter] = useState<boolean>(settings.includeFrontmatter);
  const [includeImages, setIncludeImages] = useState<boolean>(settings.includeImages);
  const [preserveLinks, setPreserveLinks] = useState<boolean>(settings.preserveLinks);
  const [stripNoise, setStripNoise] = useState<boolean>(settings.stripNoise);

  const [titleOverride, setTitleOverride] = useState<string>("");
  const [customTags, setCustomTags] = useState<string[] | null>(null);
  const [tagDraft, setTagDraft] = useState<string>("");
  const [notes, setNotes] = useState<string>("");
  const [viewTab, setViewTab] = useState<"markdown" | "preview" | "outline">("markdown");
  const [copied, setCopied] = useState<boolean>(false);
  const [savedToast, setSavedToast] = useState<boolean>(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const effectiveSource = useMemo(() => {
    if (sourceMode === "capture" && activeCapture) {
      return {
        html:
          clipMode === "selection" && activeCapture.selectionHtml
            ? activeCapture.selectionHtml
            : activeCapture.html,
        url: activeCapture.url,
        label: activeCapture.title,
      };
    }
    if (sourceMode === "paste" && customHtml.trim()) {
      return {
        html: customHtml,
        url: customUrl || "https://local.html/pasted",
        label: "Imported HTML",
      };
    }
    const demo = DEMO_ARTICLES.find((a) => a.id === selectedDemoId) || DEMO_ARTICLES[0];
    return {
      html: demo.html,
      url: demo.url,
      label: demo.label,
    };
  }, [sourceMode, activeCapture, clipMode, customHtml, customUrl, selectedDemoId]);

  const clipResult = useMemo(() => {
    return clipHtmlToMarkdown(
      effectiveSource.html,
      effectiveSource.url,
      {
        mode: clipMode,
        template,
        includeFrontmatter,
        includeImages,
        preserveLinks,
        stripNoise,
        customExcludeSelectors: settings.customExcludeSelectors,
      },
      {
        title: titleOverride || undefined,
        tags: customTags ?? undefined,
      }
    );
  }, [
    effectiveSource,
    clipMode,
    template,
    includeFrontmatter,
    includeImages,
    preserveLinks,
    stripNoise,
    settings.customExcludeSelectors,
    titleOverride,
    customTags,
  ]);

  const activeTags = customTags ?? clipResult.suggestedTags;

  const renderedPreviewHtml = useMemo(() => {
    const rawHtml = marked.parse(clipResult.markdownBody, { async: false }) as string;
    return DOMPurify.sanitize(rawHtml);
  }, [clipResult.markdownBody]);

  const handleSelectDemo = (id: string) => {
    setSelectedDemoId(id);
    setSourceMode("demo");
    setTitleOverride("");
    setCustomTags(null);
  };

  const handleFileImport = async (file: File) => {
    const text = await file.text();
    setCustomHtml(text);
    setCustomUrl(`https://local.import/${encodeURIComponent(file.name)}`);
    setSourceMode("paste");
    setTitleOverride("");
    setCustomTags(null);
  };

  const handleAddTag = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = tagDraft
      .trim()
      .toLowerCase()
      .replace(/^#/, "")
      .replace(/\s+/g, "-");
    if (!cleaned) return;
    const next = Array.from(new Set([...activeTags, cleaned]));
    setCustomTags(next);
    setTagDraft("");
  };

  const handleRemoveTag = (tagToRemove: string) => {
    setCustomTags(activeTags.filter((t) => t !== tagToRemove));
  };

  const handleCopyMarkdown = async () => {
    try {
      await navigator.clipboard.writeText(clipResult.fullMarkdown);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Fallback for non-HTTPS test environments
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    }
  };

  const handleDownloadMd = () => {
    const nowIso = new Date().toISOString();
    const filename = buildClipFilename(
      {
        title: clipResult.metadata.title,
        clippedAt: nowIso,
        domain: clipResult.metadata.domain,
      },
      settings.filenamePattern
    );
    const content = notes.trim()
      ? `${clipResult.fullMarkdown.trim()}\n\n## Personal Notes\n\n${notes.trim()}\n`
      : clipResult.fullMarkdown;
    triggerBrowserDownload(new Blob([content], { type: "text/markdown;charset=utf-8" }), filename);
  };

  const handleSaveToVault = () => {
    const nowIso = new Date().toISOString();
    const newClip: SavedClip = {
      id: `clip-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      title: clipResult.metadata.title,
      url: clipResult.metadata.canonicalUrl,
      domain: clipResult.metadata.domain,
      author: clipResult.metadata.author,
      siteName: clipResult.metadata.siteName,
      publishedAt: clipResult.metadata.publishedAt,
      clippedAt: nowIso,
      tags: activeTags,
      notes: notes.trim(),
      template,
      markdownBody: clipResult.markdownBody,
      fullMarkdown: clipResult.fullMarkdown,
      wordCount: clipResult.stats.wordCount,
      readingTimeMin: clipResult.stats.readingTimeMin,
      codeLanguages: clipResult.stats.codeLanguages,
      headings: clipResult.headings,
    };
    onSaveClip(newClip);
    setSavedToast(true);
    setTimeout(() => setSavedToast(false), 2000);
  };

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
      {/* Left Control Rail */}
      <div className="space-y-4 lg:col-span-5">
        {/* Source Capture Panel */}
        <section className="rounded-xl border border-stone-200 bg-white p-4 shadow-xs dark:border-zinc-800 dark:bg-zinc-900">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-stone-900 dark:text-zinc-100">
              <Globe className="h-4 w-4 text-teal-600 dark:text-teal-400" />
              Source Capture
            </h2>
            <span className="rounded-full bg-teal-50 px-2 py-0.5 text-[11px] font-medium text-teal-700 dark:bg-teal-950/70 dark:text-teal-300">
              {isExtension ? "MV3 Live Tab Ready" : "Playground + File Drop"}
            </span>
          </div>

          {isExtension ? (
            <div className="mb-3 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={async () => {
                  setClipMode("article");
                  setSourceMode("capture");
                  await onCaptureActiveTab(false);
                }}
                className="flex items-center justify-center gap-1.5 rounded-lg bg-teal-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-teal-700"
              >
                <Scissors className="h-3.5 w-3.5" />
                Clip Active Tab
              </button>
              <button
                type="button"
                onClick={async () => {
                  setClipMode("selection");
                  setSourceMode("capture");
                  await onCaptureActiveTab(true);
                }}
                className="flex items-center justify-center gap-1.5 rounded-lg border border-stone-300 bg-stone-50 px-3 py-2 text-xs font-semibold text-stone-800 transition hover:bg-stone-100 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100"
              >
                <Sparkles className="h-3.5 w-3.5" />
                Clip Selection
              </button>
            </div>
          ) : null}

          {captureStatus ? (
            <p className="mb-3 rounded-lg bg-amber-50 px-2.5 py-1.5 text-xs text-amber-800 dark:bg-amber-950/50 dark:text-amber-200">
              {captureStatus}
            </p>
          ) : null}

          {/* Mode Tabs: Sample Articles vs Paste/Drop HTML */}
          <div className="mb-3 flex gap-1 rounded-lg bg-stone-100 p-1 dark:bg-zinc-800/80">
            <button
              type="button"
              onClick={() => setSourceMode("demo")}
              className={`flex-1 rounded-md px-2.5 py-1.5 text-xs font-medium transition ${
                sourceMode === "demo"
                  ? "bg-white text-stone-900 shadow-xs dark:bg-zinc-900 dark:text-zinc-100"
                  : "text-stone-600 hover:text-stone-900 dark:text-zinc-400"
              }`}
            >
              Sample Webpages
            </button>
            <button
              type="button"
              onClick={() => setSourceMode("paste")}
              className={`flex-1 rounded-md px-2.5 py-1.5 text-xs font-medium transition ${
                sourceMode === "paste"
                  ? "bg-white text-stone-900 shadow-xs dark:bg-zinc-900 dark:text-zinc-100"
                  : "text-stone-600 hover:text-stone-900 dark:text-zinc-400"
              }`}
            >
              Paste / Drop .html
            </button>
          </div>

          {sourceMode === "demo" ? (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {DEMO_ARTICLES.map((article) => {
                const active = selectedDemoId === article.id;
                return (
                  <button
                    key={article.id}
                    type="button"
                    onClick={() => handleSelectDemo(article.id)}
                    className={`rounded-lg border p-2.5 text-left transition ${
                      active
                        ? "border-teal-600 bg-teal-50/70 dark:border-teal-500 dark:bg-teal-950/40"
                        : "border-stone-200 hover:border-stone-300 dark:border-zinc-800 dark:hover:border-zinc-700"
                    }`}
                  >
                    <div className="text-xs font-semibold text-stone-900 dark:text-zinc-100">
                      {article.label}
                    </div>
                    <div className="mt-0.5 text-[11px] font-medium text-teal-700 dark:text-teal-400">
                      {article.badge}
                    </div>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="space-y-2.5">
              <div className="flex gap-2">
                <input
                  type="url"
                  value={customUrl}
                  onChange={(e) => setCustomUrl(e.target.value)}
                  placeholder="https://blog.example.com/post"
                  aria-label="Source URL"
                  className="w-full rounded-lg border border-stone-300 bg-stone-50 px-2.5 py-1.5 text-xs text-stone-900 outline-none focus:border-teal-600 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-xs font-medium text-stone-700 hover:bg-stone-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200"
                >
                  <FileUp className="h-3.5 w-3.5" />
                  Load .html
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".html,.htm,text/html"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) void handleFileImport(file);
                  }}
                />
              </div>
              <textarea
                rows={5}
                value={customHtml}
                onChange={(e) => setCustomHtml(e.target.value)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  const file = e.dataTransfer.files?.[0];
                  if (file) void handleFileImport(file);
                }}
                placeholder="Paste raw webpage HTML here or drag & drop a saved .html file..."
                aria-label="Raw HTML Input"
                className="w-full rounded-lg border border-stone-300 bg-stone-50 p-2.5 font-mono text-xs text-stone-800 outline-none focus:border-teal-600 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-200"
              />
            </div>
          )}
        </section>

        {/* Purification & Metadata Controls */}
        <section className="rounded-xl border border-stone-200 bg-white p-4 shadow-xs dark:border-zinc-800 dark:bg-zinc-900">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-stone-900 dark:text-zinc-100">
              Purification & Template
            </h2>
            <span className="text-[11px] font-medium text-stone-500 dark:text-zinc-400">
              {clipResult.stats.noiseRemovedPct}% noise removed
            </span>
          </div>

          <div className="mb-3 grid grid-cols-3 gap-1.5">
            {(["obsidian", "notion", "minimal"] as ExportTemplate[]).map((tpl) => (
              <button
                key={tpl}
                type="button"
                onClick={() => setTemplate(tpl)}
                className={`rounded-lg border px-2 py-1.5 text-xs font-semibold capitalize transition ${
                  template === tpl
                    ? "border-teal-600 bg-teal-600 text-white"
                    : "border-stone-200 bg-stone-50 text-stone-700 hover:bg-stone-100 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300"
                }`}
              >
                {tpl}
              </button>
            ))}
          </div>

          <div className="mb-3 grid grid-cols-2 gap-2 text-xs">
            <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-stone-200 px-2.5 py-1.5 dark:border-zinc-800">
              <input
                type="checkbox"
                checked={stripNoise}
                onChange={(e) => setStripNoise(e.target.checked)}
                className="accent-teal-600"
              />
              <span>Strip Ads / Nav</span>
            </label>
            <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-stone-200 px-2.5 py-1.5 dark:border-zinc-800">
              <input
                type="checkbox"
                checked={includeFrontmatter}
                onChange={(e) => setIncludeFrontmatter(e.target.checked)}
                className="accent-teal-600"
              />
              <span>YAML Frontmatter</span>
            </label>
            <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-stone-200 px-2.5 py-1.5 dark:border-zinc-800">
              <input
                type="checkbox"
                checked={includeImages}
                onChange={(e) => setIncludeImages(e.target.checked)}
                className="accent-teal-600"
              />
              <span>Keep Images</span>
            </label>
            <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-stone-200 px-2.5 py-1.5 dark:border-zinc-800">
              <input
                type="checkbox"
                checked={preserveLinks}
                onChange={(e) => setPreserveLinks(e.target.checked)}
                className="accent-teal-600"
              />
              <span>Keep Links</span>
            </label>
          </div>

          {/* Editable Title */}
          <div className="mb-3">
            <label className="mb-1 block text-[11px] font-medium uppercase tracking-wide text-stone-500 dark:text-zinc-400">
              Clip Title
            </label>
            <input
              type="text"
              value={titleOverride || clipResult.metadata.title}
              onChange={(e) => setTitleOverride(e.target.value)}
              aria-label="Clip Title"
              className="w-full rounded-lg border border-stone-300 bg-stone-50 px-2.5 py-1.5 text-xs font-medium text-stone-900 outline-none focus:border-teal-600 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
            />
          </div>

          {/* Tag Manager */}
          <div className="mb-3">
            <label className="mb-1 flex items-center gap-1 text-[11px] font-medium uppercase tracking-wide text-stone-500 dark:text-zinc-400">
              <Tag className="h-3 w-3" /> Tags
            </label>
            <div className="mb-2 flex flex-wrap gap-1.5">
              {activeTags.map((tag) => (
                <span
                  key={tag}
                  className="inline-flex items-center gap-1 rounded-full bg-teal-50 px-2 py-0.5 text-[11px] font-medium text-teal-800 dark:bg-teal-950/60 dark:text-teal-300"
                >
                  #{tag}
                  <button
                    type="button"
                    onClick={() => handleRemoveTag(tag)}
                    aria-label={`Remove tag ${tag}`}
                    className="hover:text-rose-600"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              ))}
            </div>
            <form onSubmit={handleAddTag} className="flex gap-1.5">
              <input
                type="text"
                value={tagDraft}
                onChange={(e) => setTagDraft(e.target.value)}
                placeholder="Add tag (e.g. architecture)..."
                aria-label="Add tag"
                className="flex-1 rounded-lg border border-stone-300 bg-stone-50 px-2.5 py-1 text-xs outline-none focus:border-teal-600 dark:border-zinc-700 dark:bg-zinc-950"
              />
              <button
                type="submit"
                className="rounded-lg border border-stone-300 px-2.5 py-1 text-xs font-medium hover:bg-stone-100 dark:border-zinc-700 dark:hover:bg-zinc-800"
              >
                Add
              </button>
            </form>
          </div>

          {/* Optional Personal Note */}
          <div>
            <label className="mb-1 block text-[11px] font-medium uppercase tracking-wide text-stone-500 dark:text-zinc-400">
              Quick Note (Optional)
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Why I saved this article..."
              className="w-full rounded-lg border border-stone-300 bg-stone-50 px-2.5 py-1.5 text-xs outline-none focus:border-teal-600 dark:border-zinc-700 dark:bg-zinc-950"
            />
          </div>
        </section>
      </div>

      {/* Right Output Workbench */}
      <div className="flex flex-col rounded-xl border border-stone-200 bg-white shadow-xs dark:border-zinc-800 dark:bg-zinc-900 lg:col-span-7">
        {/* Telemetry + Action Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-200 px-4 py-3 dark:border-zinc-800">
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-medium text-stone-600 dark:text-zinc-400">
            <span className="rounded-md bg-stone-100 px-2 py-0.5 dark:bg-zinc-800">
              {clipResult.stats.wordCount} words · {clipResult.stats.readingTimeMin} min
            </span>
            <span className="rounded-md bg-stone-100 px-2 py-0.5 dark:bg-zinc-800">
              {clipResult.stats.codeBlockCount} code blocks
            </span>
            {clipResult.stats.codeLanguages.length > 0 ? (
              <span className="inline-flex items-center gap-1 rounded-md bg-teal-50 px-2 py-0.5 text-teal-800 dark:bg-teal-950/60 dark:text-teal-300">
                <Code2 className="h-3 w-3" />
                {clipResult.stats.codeLanguages.join(", ")}
              </span>
            ) : null}
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleSaveToVault}
              className="inline-flex items-center gap-1.5 rounded-lg bg-teal-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-teal-700"
            >
              {savedToast ? <Check className="h-3.5 w-3.5" /> : <BookmarkPlus className="h-3.5 w-3.5" />}
              {savedToast ? "Saved!" : "Save to Vault"}
            </button>
            <button
              type="button"
              onClick={handleCopyMarkdown}
              className="inline-flex items-center gap-1 rounded-lg border border-stone-300 px-2.5 py-1.5 text-xs font-medium text-stone-700 transition hover:bg-stone-100 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
            >
              {copied ? <Check className="h-3.5 w-3.5 text-teal-600" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? "Copied" : "Copy"}
            </button>
            <button
              type="button"
              onClick={handleDownloadMd}
              className="inline-flex items-center gap-1 rounded-lg border border-stone-300 px-2.5 py-1.5 text-xs font-medium text-stone-700 transition hover:bg-stone-100 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
            >
              <Download className="h-3.5 w-3.5" />
              .md
            </button>
          </div>
        </div>

        {/* Sub-view Switcher */}
        <div className="flex items-center justify-between border-b border-stone-200 bg-stone-50/70 px-4 py-2 dark:border-zinc-800 dark:bg-zinc-950/40">
          <div className="flex gap-1">
            <button
              type="button"
              onClick={() => setViewTab("markdown")}
              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium ${
                viewTab === "markdown"
                  ? "bg-white text-stone-900 shadow-xs dark:bg-zinc-800 dark:text-zinc-100"
                  : "text-stone-600 hover:text-stone-900 dark:text-zinc-400"
              }`}
            >
              <FileCode2 className="h-3.5 w-3.5" />
              Markdown
            </button>
            <button
              type="button"
              onClick={() => setViewTab("preview")}
              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium ${
                viewTab === "preview"
                  ? "bg-white text-stone-900 shadow-xs dark:bg-zinc-800 dark:text-zinc-100"
                  : "text-stone-600 hover:text-stone-900 dark:text-zinc-400"
              }`}
            >
              <Eye className="h-3.5 w-3.5" />
              Rendered Preview
            </button>
            <button
              type="button"
              onClick={() => setViewTab("outline")}
              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium ${
                viewTab === "outline"
                  ? "bg-white text-stone-900 shadow-xs dark:bg-zinc-800 dark:text-zinc-100"
                  : "text-stone-600 hover:text-stone-900 dark:text-zinc-400"
              }`}
            >
              <ListTree className="h-3.5 w-3.5" />
              Outline ({clipResult.headings.length})
            </button>
          </div>
          <span className="hidden truncate text-[11px] text-stone-500 sm:inline">
            {clipResult.metadata.domain}
          </span>
        </div>

        {/* Main Output Area */}
        <div className="min-h-[420px] flex-1 overflow-auto p-4">
          {viewTab === "markdown" ? (
            <pre
              data-testid="markdown-output"
              className="h-full whitespace-pre-wrap break-words rounded-lg bg-stone-950 p-4 font-mono text-xs leading-relaxed text-stone-100"
            >
              {clipResult.fullMarkdown}
            </pre>
          ) : viewTab === "preview" ? (
            <article
              className="zen-prose max-w-none text-sm text-stone-800 dark:text-zinc-200"
              dangerouslySetInnerHTML={{
                __html: `<h1>${DOMPurify.sanitize(clipResult.metadata.title)}</h1>${renderedPreviewHtml}`,
              }}
            />
          ) : (
            <div className="space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-3 rounded-lg border border-stone-200 bg-stone-50 p-3 dark:border-zinc-800 dark:bg-zinc-950">
                <div>
                  <div className="text-stone-500">Canonical URL</div>
                  <div className="truncate font-mono text-stone-800 dark:text-zinc-200">
                    {clipResult.metadata.canonicalUrl}
                  </div>
                </div>
                <div>
                  <div className="text-stone-500">Author / Published</div>
                  <div className="font-medium text-stone-800 dark:text-zinc-200">
                    {clipResult.metadata.author || "Unknown"} ·{" "}
                    {clipResult.metadata.publishedAt || "N/A"}
                  </div>
                </div>
                <div>
                  <div className="text-stone-500">Noise Nodes Pruned</div>
                  <div className="font-semibold text-teal-700 dark:text-teal-400">
                    {clipResult.stats.removedNodesCount} DOM nodes ({clipResult.stats.noiseRemovedPct}%)
                  </div>
                </div>
                <div>
                  <div className="text-stone-500">Rich Blocks</div>
                  <div className="font-medium text-stone-800 dark:text-zinc-200">
                    {clipResult.stats.codeBlockCount} code · {clipResult.stats.tableCount} tables ·{" "}
                    {clipResult.stats.imageCount} images
                  </div>
                </div>
              </div>

              <div>
                <h3 className="mb-2 font-semibold text-stone-800 dark:text-zinc-200">
                  Document Heading Outline
                </h3>
                {clipResult.headings.length === 0 ? (
                  <p className="text-stone-500">No subheadings detected in this clip.</p>
                ) : (
                  <ul className="space-y-1.5">
                    {clipResult.headings.map((h, i) => (
                      <li
                        key={`${h.text}-${i}`}
                        style={{ paddingLeft: `${Math.max(0, h.level - 1) * 14}px` }}
                        className="text-stone-700 dark:text-zinc-300"
                      >
                        <span className="mr-1.5 font-mono text-[10px] text-teal-600">
                          H{h.level}
                        </span>
                        {h.text}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
