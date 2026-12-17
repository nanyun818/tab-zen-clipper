import React, { useState } from "react";
import { Chrome, Plus, SlidersHorizontal, Trash2 } from "lucide-react";
import type { ClipperSettings, ExportTemplate, FilenamePattern } from "../types/clipper";

interface RulesPanelProps {
  settings: ClipperSettings;
  onUpdateSettings: (next: ClipperSettings) => void;
}

export const RulesPanel: React.FC<RulesPanelProps> = ({ settings, onUpdateSettings }) => {
  const [selectorDraft, setSelectorDraft] = useState("");

  const addSelector = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = selectorDraft.trim();
    if (!trimmed) return;
    if (settings.customExcludeSelectors.includes(trimmed)) {
      setSelectorDraft("");
      return;
    }
    onUpdateSettings({
      ...settings,
      customExcludeSelectors: [...settings.customExcludeSelectors, trimmed],
    });
    setSelectorDraft("");
  };

  const removeSelector = (sel: string) => {
    onUpdateSettings({
      ...settings,
      customExcludeSelectors: settings.customExcludeSelectors.filter((s) => s !== sel),
    });
  };

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      <section className="rounded-xl border border-stone-200 bg-white p-5 shadow-xs dark:border-zinc-800 dark:bg-zinc-900">
        <h2 className="mb-4 flex items-center gap-2 text-sm font-semibold text-stone-900 dark:text-zinc-100">
          <SlidersHorizontal className="h-4 w-4 text-teal-600" />
          Default Clipping & Naming Rules
        </h2>

        <div className="space-y-4 text-xs">
          <div>
            <label className="mb-1.5 block font-medium text-stone-700 dark:text-zinc-300">
              Default Export Template
            </label>
            <select
              value={settings.defaultTemplate}
              onChange={(e) =>
                onUpdateSettings({
                  ...settings,
                  defaultTemplate: e.target.value as ExportTemplate,
                })
              }
              className="w-full rounded-lg border border-stone-300 bg-stone-50 px-3 py-2 dark:border-zinc-700 dark:bg-zinc-950"
            >
              <option value="obsidian">Obsidian (YAML Frontmatter + Tags)</option>
              <option value="notion">Notion (Metadata Callout Header)</option>
              <option value="minimal">Minimal (Pure Markdown + Source URL)</option>
            </select>
          </div>

          <div>
            <label className="mb-1.5 block font-medium text-stone-700 dark:text-zinc-300">
              Exported Filename Pattern
            </label>
            <select
              value={settings.filenamePattern}
              onChange={(e) =>
                onUpdateSettings({
                  ...settings,
                  filenamePattern: e.target.value as FilenamePattern,
                })
              }
              className="w-full rounded-lg border border-stone-300 bg-stone-50 px-3 py-2 dark:border-zinc-700 dark:bg-zinc-950"
            >
              <option value="date-slug">YYYY-MM-DD-article-slug.md</option>
              <option value="slug">article-slug.md</option>
              <option value="domain-slug">domain-article-slug.md</option>
            </select>
          </div>

          <div>
            <label className="mb-1.5 block font-medium text-stone-700 dark:text-zinc-300">
              Custom CSS Exclusion Selectors
            </label>
            <p className="mb-2 text-[11px] text-stone-500">
              Automatically strip recurring banners, TOCs, or paywall elements before Markdown conversion.
            </p>
            <form onSubmit={addSelector} className="mb-2.5 flex gap-2">
              <input
                type="text"
                value={selectorDraft}
                onChange={(e) => setSelectorDraft(e.target.value)}
                placeholder=".author-bio, #comments, .cta-card"
                className="flex-1 rounded-lg border border-stone-300 bg-stone-50 px-2.5 py-1.5 font-mono text-xs outline-none focus:border-teal-600 dark:border-zinc-700 dark:bg-zinc-950"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1 rounded-lg bg-teal-600 px-3 py-1.5 font-semibold text-white hover:bg-teal-700"
              >
                <Plus className="h-3.5 w-3.5" />
                Add
              </button>
            </form>
            <div className="flex flex-wrap gap-1.5">
              {settings.customExcludeSelectors.map((sel) => (
                <span
                  key={sel}
                  className="inline-flex items-center gap-1.5 rounded-md bg-stone-100 px-2 py-1 font-mono text-[11px] text-stone-700 dark:bg-zinc-800 dark:text-zinc-300"
                >
                  {sel}
                  <button
                    type="button"
                    onClick={() => removeSelector(sel)}
                    aria-label={`Remove selector ${sel}`}
                    className="text-stone-400 hover:text-rose-600"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </span>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="rounded-xl border border-stone-200 bg-white p-5 shadow-xs dark:border-zinc-800 dark:bg-zinc-900">
        <h2 className="mb-4 flex items-center gap-2 text-sm font-semibold text-stone-900 dark:text-zinc-100">
          <Chrome className="h-4 w-4 text-teal-600" />
          Load in Chrome / Edge (Manifest V3)
        </h2>

        <ol className="space-y-3 text-xs leading-relaxed text-stone-700 dark:text-zinc-300">
          <li>
            <span className="font-semibold text-stone-900 dark:text-zinc-100">1. Build the MV3 bundle:</span>{" "}
            Run <code className="rounded bg-stone-100 px-1.5 py-0.5 font-mono dark:bg-zinc-800">pnpm run build</code> to generate{" "}
            <code className="rounded bg-stone-100 px-1.5 py-0.5 font-mono dark:bg-zinc-800">dist/</code> containing{" "}
            <code className="font-mono">manifest.json</code>, <code className="font-mono">background.js</code>, and{" "}
            <code className="font-mono">content.js</code>.
          </li>
          <li>
            <span className="font-semibold text-stone-900 dark:text-zinc-100">2. Open Extensions page:</span>{" "}
            Navigate to <code className="rounded bg-stone-100 px-1.5 py-0.5 font-mono dark:bg-zinc-800">chrome://extensions</code> or{" "}
            <code className="rounded bg-stone-100 px-1.5 py-0.5 font-mono dark:bg-zinc-800">edge://extensions</code> and enable{" "}
            <strong>Developer mode</strong>.
          </li>
          <li>
            <span className="font-semibold text-stone-900 dark:text-zinc-100">3. Load unpacked:</span>{" "}
            Click <strong>Load unpacked</strong> and select the built <code className="font-mono">dist/</code> directory.
          </li>
          <li>
            <span className="font-semibold text-stone-900 dark:text-zinc-100">4. Clip anywhere:</span>{" "}
            Press <kbd className="rounded border border-stone-300 px-1.5 py-0.5 font-mono text-[11px] dark:border-zinc-700">Alt+Shift+M</kbd>, right-click any page/selection, or click the toolbar icon. Zero telemetry, 100% local storage.
          </li>
        </ol>
      </section>
    </div>
  );
};
