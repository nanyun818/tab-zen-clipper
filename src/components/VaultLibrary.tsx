import React, { useMemo, useRef, useState } from "react";
import {
  Archive,
  Check,
  Copy,
  Download,
  ExternalLink,
  FileJson,
  FolderUp,
  Search,
  Tag,
  Trash2,
} from "lucide-react";
import {
  buildClipFilename,
  exportObsidianVaultZip,
  parseVaultBackup,
  serializeVaultBackup,
  triggerBrowserDownload,
} from "../core/exporter";
import { collectVaultFacets, searchClips } from "../core/search";
import type { FilenamePattern, SavedClip } from "../types/clipper";

interface VaultLibraryProps {
  clips: SavedClip[];
  filenamePattern: FilenamePattern;
  onDeleteClip: (id: string) => void;
  onUpdateClip: (clip: SavedClip) => void;
  onImportClips: (incoming: SavedClip[]) => void;
}

export const VaultLibrary: React.FC<VaultLibraryProps> = ({
  clips,
  filenamePattern,
  onDeleteClip,
  onUpdateClip,
  onImportClips,
}) => {
  const [query, setQuery] = useState("");
  const [selectedTag, setSelectedTag] = useState("");
  const [selectedDomain, setSelectedDomain] = useState("");
  const [sortBy, setSortBy] = useState<"relevance" | "newest" | "reading-time">("relevance");
  const [activeClipId, setActiveClipId] = useState<string>(clips[0]?.id || "");
  const [copiedId, setCopiedId] = useState<string>("");
  const [exportingZip, setExportingZip] = useState(false);
  const [importFeedback, setImportFeedback] = useState("");
  const importInputRef = useRef<HTMLInputElement | null>(null);

  const facets = useMemo(() => collectVaultFacets(clips), [clips]);

  const hits = useMemo(
    () =>
      searchClips(clips, {
        query,
        tag: selectedTag,
        domain: selectedDomain,
        sortBy,
      }),
    [clips, query, selectedTag, selectedDomain, sortBy]
  );

  const activeClip = useMemo(() => {
    return (
      hits.find((h) => h.clip.id === activeClipId)?.clip ||
      hits[0]?.clip ||
      null
    );
  }, [hits, activeClipId]);

  const handleExportZip = async () => {
    if (clips.length === 0) return;
    setExportingZip(true);
    try {
      const targetClips = hits.length > 0 ? hits.map((h) => h.clip) : clips;
      const bytes = await exportObsidianVaultZip(targetClips, filenamePattern);
      const copy = new Uint8Array(bytes.byteLength);
      copy.set(bytes);
      const blob = new Blob([copy.buffer], { type: "application/zip" });
      const dateStr = new Date().toISOString().slice(0, 10);
      triggerBrowserDownload(blob, `tabzen-obsidian-vault-${dateStr}.zip`);
    } finally {
      setExportingZip(false);
    }
  };

  const handleExportJson = () => {
    const json = serializeVaultBackup(clips);
    const dateStr = new Date().toISOString().slice(0, 10);
    triggerBrowserDownload(
      new Blob([json], { type: "application/json;charset=utf-8" }),
      `tabzen-backup-${dateStr}.json`
    );
  };

  const handleImportJson = async (file: File) => {
    try {
      const text = await file.text();
      const imported = parseVaultBackup(text);
      onImportClips(imported);
      setImportFeedback(`Imported ${imported.length} clips into your local vault.`);
      setTimeout(() => setImportFeedback(""), 3000);
    } catch (err) {
      setImportFeedback(err instanceof Error ? err.message : "Failed to import backup JSON.");
    }
  };

  const handleCopy = async (clip: SavedClip) => {
    try {
      await navigator.clipboard.writeText(clip.fullMarkdown);
    } catch {
      // Ignore in headless tests
    }
    setCopiedId(clip.id);
    setTimeout(() => setCopiedId(""), 1600);
  };

  return (
    <div className="space-y-4">
      {/* Search + Export Toolbar */}
      <div className="rounded-xl border border-stone-200 bg-white p-4 shadow-xs dark:border-zinc-800 dark:bg-zinc-900">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[220px] flex-1">
            <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-stone-400" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Full-text search clips (English & 中文, code, tags)..."
              aria-label="Search vault clips"
              className="w-full rounded-lg border border-stone-300 bg-stone-50 py-2 pr-3 pl-9 text-xs text-stone-900 outline-none focus:border-teal-600 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
            />
          </div>

          <select
            value={selectedDomain}
            onChange={(e) => setSelectedDomain(e.target.value)}
            aria-label="Filter by domain"
            className="rounded-lg border border-stone-300 bg-stone-50 px-2.5 py-2 text-xs text-stone-700 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-200"
          >
            <option value="">All Domains ({facets.domains.length})</option>
            {facets.domains.map((d) => (
              <option key={d.name} value={d.name}>
                {d.name} ({d.count})
              </option>
            ))}
          </select>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as "relevance" | "newest" | "reading-time")}
            aria-label="Sort clips"
            className="rounded-lg border border-stone-300 bg-stone-50 px-2.5 py-2 text-xs text-stone-700 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-200"
          >
            <option value="relevance">Sort: Relevance</option>
            <option value="newest">Sort: Newest</option>
            <option value="reading-time">Sort: Longest Read</option>
          </select>

          <button
            type="button"
            onClick={() => void handleExportZip()}
            disabled={exportingZip || clips.length === 0}
            className="inline-flex items-center gap-1.5 rounded-lg bg-teal-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-teal-700 disabled:opacity-50"
          >
            <Archive className="h-3.5 w-3.5" />
            {exportingZip ? "Packing..." : "Obsidian ZIP"}
          </button>

          <button
            type="button"
            onClick={handleExportJson}
            className="inline-flex items-center gap-1 rounded-lg border border-stone-300 px-2.5 py-2 text-xs font-medium text-stone-700 hover:bg-stone-100 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
          >
            <FileJson className="h-3.5 w-3.5" />
            Backup
          </button>

          <button
            type="button"
            onClick={() => importInputRef.current?.click()}
            className="inline-flex items-center gap-1 rounded-lg border border-stone-300 px-2.5 py-2 text-xs font-medium text-stone-700 hover:bg-stone-100 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
          >
            <FolderUp className="h-3.5 w-3.5" />
            Import
          </button>
          <input
            ref={importInputRef}
            type="file"
            accept=".json,application/json"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void handleImportJson(file);
            }}
          />
        </div>

        {/* Tag Pills */}
        {facets.tags.length > 0 ? (
          <div className="mt-3 flex flex-wrap items-center gap-1.5">
            <Tag className="h-3.5 w-3.5 text-stone-400" />
            <button
              type="button"
              onClick={() => setSelectedTag("")}
              className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium transition ${
                selectedTag === ""
                  ? "bg-stone-900 text-white dark:bg-zinc-100 dark:text-zinc-900"
                  : "bg-stone-100 text-stone-700 hover:bg-stone-200 dark:bg-zinc-800 dark:text-zinc-300"
              }`}
            >
              All ({clips.length})
            </button>
            {facets.tags.map((t) => (
              <button
                key={t.name}
                type="button"
                onClick={() => setSelectedTag(selectedTag === t.name ? "" : t.name)}
                className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium transition ${
                  selectedTag === t.name
                    ? "bg-teal-600 text-white"
                    : "bg-stone-100 text-stone-700 hover:bg-stone-200 dark:bg-zinc-800 dark:text-zinc-300"
                }`}
              >
                #{t.name} ({t.count})
              </button>
            ))}
          </div>
        ) : null}

        {importFeedback ? (
          <p className="mt-2 text-xs font-medium text-teal-700 dark:text-teal-400">
            {importFeedback}
          </p>
        ) : null}
      </div>

      {/* Results List + Detail Inspector */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="space-y-2 lg:col-span-5">
          {hits.length === 0 ? (
            <div className="rounded-xl border border-dashed border-stone-300 bg-white p-8 text-center text-xs text-stone-500 dark:border-zinc-700 dark:bg-zinc-900">
              No clips match your current search or filter.
            </div>
          ) : (
            hits.map((hit) => {
              const selected = activeClip?.id === hit.clip.id;
              return (
                <button
                  key={hit.clip.id}
                  type="button"
                  onClick={() => setActiveClipId(hit.clip.id)}
                  className={`block w-full rounded-xl border p-3.5 text-left transition ${
                    selected
                      ? "border-teal-600 bg-teal-50/60 shadow-xs dark:border-teal-500 dark:bg-teal-950/30"
                      : "border-stone-200 bg-white hover:border-stone-300 dark:border-zinc-800 dark:bg-zinc-900"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-xs font-semibold text-stone-900 dark:text-zinc-100">
                      {hit.clip.title}
                    </h3>
                    <span className="shrink-0 text-[10px] font-medium text-stone-500">
                      {hit.clip.readingTimeMin}m
                    </span>
                  </div>
                  <div className="mt-1 flex items-center gap-2 text-[11px] text-stone-500 dark:text-zinc-400">
                    <span>{hit.clip.domain}</span>
                    <span>·</span>
                    <span>{hit.clip.clippedAt.slice(0, 10)}</span>
                    {query.trim() ? (
                      <span className="rounded bg-teal-100 px-1.5 py-0.2 text-[10px] text-teal-800 dark:bg-teal-900 dark:text-teal-200">
                        score {hit.score.toFixed(1)}
                      </span>
                    ) : null}
                  </div>
                  <p className="mt-1.5 line-clamp-2 text-[11px] leading-relaxed text-stone-600 dark:text-zinc-400">
                    {hit.snippet}
                  </p>
                  <div className="mt-2 flex flex-wrap gap-1">
                    {hit.clip.tags.map((t) => (
                      <span
                        key={t}
                        className="rounded bg-stone-100 px-1.5 py-0.5 text-[10px] font-medium text-stone-600 dark:bg-zinc-800 dark:text-zinc-300"
                      >
                        #{t}
                      </span>
                    ))}
                  </div>
                </button>
              );
            })
          )}
        </div>

        {/* Active Clip Viewer */}
        <div className="rounded-xl border border-stone-200 bg-white p-4 shadow-xs dark:border-zinc-800 dark:bg-zinc-900 lg:col-span-7">
          {activeClip ? (
            <div className="space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-2 border-b border-stone-200 pb-3 dark:border-zinc-800">
                <div>
                  <h2 className="text-sm font-bold text-stone-900 dark:text-zinc-100">
                    {activeClip.title}
                  </h2>
                  <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-stone-500">
                    <a
                      href={activeClip.url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-teal-700 hover:underline dark:text-teal-400"
                    >
                      {activeClip.domain}
                      <ExternalLink className="h-3 w-3" />
                    </a>
                    <span>·</span>
                    <span>{activeClip.wordCount} words</span>
                    {activeClip.author ? (
                      <>
                        <span>·</span>
                        <span>{activeClip.author}</span>
                      </>
                    ) : null}
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => void handleCopy(activeClip)}
                    className="inline-flex items-center gap-1 rounded-lg border border-stone-300 px-2.5 py-1.5 text-xs font-medium hover:bg-stone-100 dark:border-zinc-700 dark:hover:bg-zinc-800"
                  >
                    {copiedId === activeClip.id ? (
                      <Check className="h-3.5 w-3.5 text-teal-600" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                    {copiedId === activeClip.id ? "Copied" : "Copy"}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const fname = buildClipFilename(activeClip, filenamePattern);
                      triggerBrowserDownload(
                        new Blob([activeClip.fullMarkdown], { type: "text/markdown;charset=utf-8" }),
                        fname
                      );
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-stone-300 px-2.5 py-1.5 text-xs font-medium hover:bg-stone-100 dark:border-zinc-700 dark:hover:bg-zinc-800"
                  >
                    <Download className="h-3.5 w-3.5" />
                    .md
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteClip(activeClip.id)}
                    aria-label="Delete clip"
                    className="inline-flex items-center rounded-lg border border-rose-200 px-2 py-1.5 text-xs text-rose-600 hover:bg-rose-50 dark:border-rose-900/60 dark:hover:bg-rose-950/40"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-medium text-stone-500">
                  Personal Notes
                </label>
                <input
                  type="text"
                  value={activeClip.notes}
                  onChange={(e) => onUpdateClip({ ...activeClip, notes: e.target.value })}
                  placeholder="Add personal annotation for Obsidian MOC export..."
                  className="w-full rounded-lg border border-stone-300 bg-stone-50 px-2.5 py-1.5 text-xs outline-none focus:border-teal-600 dark:border-zinc-700 dark:bg-zinc-950"
                />
              </div>

              <pre className="max-h-[420px] overflow-auto whitespace-pre-wrap break-words rounded-lg bg-stone-950 p-3.5 font-mono text-xs leading-relaxed text-stone-100">
                {activeClip.fullMarkdown}
              </pre>
            </div>
          ) : (
            <div className="flex h-64 items-center justify-center text-xs text-stone-500">
              Select a clip from your vault to inspect its clean Markdown.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
