import { useEffect, useState } from "react";
import { BookMarked, Moon, Scissors, SlidersHorizontal, Sun } from "lucide-react";
import { ClipStudio } from "./components/ClipStudio";
import { RulesPanel } from "./components/RulesPanel";
import { VaultLibrary } from "./components/VaultLibrary";
import {
  consumePendingCapture,
  DEFAULT_SETTINGS,
  loadClips,
  loadSettings,
  saveClips,
  saveSettings,
} from "./core/storage";
import { captureActiveTab, isChromeExtensionContext } from "./extension/bridge";
import type { ClipperSettings, RawPageCapture, SavedClip } from "./types/clipper";

type WorkspaceTab = "studio" | "vault" | "rules";

export default function App() {
  const [activeTab, setActiveTab] = useState<WorkspaceTab>("studio");
  const [clips, setClips] = useState<SavedClip[]>([]);
  const [settings, setSettings] = useState<ClipperSettings>(DEFAULT_SETTINGS);
  const [activeCapture, setActiveCapture] = useState<RawPageCapture | null>(null);
  const [captureStatus, setCaptureStatus] = useState<string>("");
  const [loaded, setLoaded] = useState(false);

  const isExtension = isChromeExtensionContext();

  useEffect(() => {
    let mounted = true;
    async function bootstrap() {
      const [loadedClips, loadedSettings, pending] = await Promise.all([
        loadClips(),
        loadSettings(),
        consumePendingCapture(),
      ]);
      if (!mounted) return;
      setClips(loadedClips);
      setSettings(loadedSettings);
      if (pending) {
        setActiveCapture(pending);
        setCaptureStatus(`Captured "${pending.title}" from browser context menu.`);
      }
      setLoaded(true);
    }
    void bootstrap();
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", settings.theme === "dark");
  }, [settings.theme]);

  const handleUpdateSettings = (next: ClipperSettings) => {
    setSettings(next);
    void saveSettings(next);
  };

  const handleSaveClip = (clip: SavedClip) => {
    setClips((prev) => {
      const next = [clip, ...prev.filter((c) => c.id !== clip.id)];
      void saveClips(next);
      return next;
    });
  };

  const handleDeleteClip = (id: string) => {
    setClips((prev) => {
      const next = prev.filter((c) => c.id !== id);
      void saveClips(next);
      return next;
    });
  };

  const handleUpdateClip = (updated: SavedClip) => {
    setClips((prev) => {
      const next = prev.map((c) => (c.id === updated.id ? updated : c));
      void saveClips(next);
      return next;
    });
  };

  const handleImportClips = (incoming: SavedClip[]) => {
    setClips((prev) => {
      const existingIds = new Set(prev.map((c) => c.id));
      const merged = [...incoming.filter((c) => !existingIds.has(c.id)), ...prev];
      void saveClips(merged);
      return merged;
    });
  };

  const handleCaptureActiveTab = async (selectionOnly: boolean) => {
    setCaptureStatus("Reading active browser tab DOM...");
    try {
      const capture = await captureActiveTab(selectionOnly);
      setActiveCapture(capture);
      setCaptureStatus(
        selectionOnly
          ? `Clipped highlighted selection from ${capture.title}`
          : `Captured full DOM from ${capture.title}`
      );
    } catch (err) {
      setCaptureStatus(err instanceof Error ? err.message : "Failed to capture active tab.");
    }
  };

  return (
    <div className="min-h-screen bg-stone-50 text-stone-900 transition-colors dark:bg-zinc-950 dark:text-zinc-100">
      {/* Top Compact Navigation Header */}
      <header className="sticky top-0 z-20 border-b border-stone-200 bg-white/90 backdrop-blur dark:border-zinc-800 dark:bg-zinc-900/90">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-2.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-teal-600 text-white shadow-xs">
              <Scissors className="h-4 w-4" />
            </div>
            <div>
              <h1 className="text-sm font-bold tracking-tight text-stone-900 dark:text-zinc-100">
                TabZen Clipper
              </h1>
              <p className="text-[11px] text-stone-500 dark:text-zinc-400">
                Clean Markdown Clipper & Local FTS Vault · MV3
              </p>
            </div>
          </div>

          <nav className="flex items-center gap-1 rounded-lg bg-stone-100 p-1 dark:bg-zinc-800">
            <button
              type="button"
              onClick={() => setActiveTab("studio")}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition ${
                activeTab === "studio"
                  ? "bg-white text-teal-700 shadow-xs dark:bg-zinc-900 dark:text-teal-400"
                  : "text-stone-600 hover:text-stone-900 dark:text-zinc-400 dark:hover:text-zinc-100"
              }`}
            >
              <Scissors className="h-3.5 w-3.5" />
              Clip Studio
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("vault")}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition ${
                activeTab === "vault"
                  ? "bg-white text-teal-700 shadow-xs dark:bg-zinc-900 dark:text-teal-400"
                  : "text-stone-600 hover:text-stone-900 dark:text-zinc-400 dark:hover:text-zinc-100"
              }`}
            >
              <BookMarked className="h-3.5 w-3.5" />
              Vault ({clips.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("rules")}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition ${
                activeTab === "rules"
                  ? "bg-white text-teal-700 shadow-xs dark:bg-zinc-900 dark:text-teal-400"
                  : "text-stone-600 hover:text-stone-900 dark:text-zinc-400 dark:hover:text-zinc-100"
              }`}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              Rules & MV3
            </button>
          </nav>

          <button
            type="button"
            onClick={() =>
              handleUpdateSettings({
                ...settings,
                theme: settings.theme === "dark" ? "light" : "dark",
              })
            }
            aria-label="Toggle color theme"
            className="rounded-lg border border-stone-200 p-2 text-stone-600 transition hover:bg-stone-100 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
          >
            {settings.theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-5">
        {!loaded ? (
          <div className="py-12 text-center text-xs text-stone-500">Loading local vault...</div>
        ) : activeTab === "studio" ? (
          <ClipStudio
            settings={settings}
            isExtension={isExtension}
            activeCapture={activeCapture}
            onCaptureActiveTab={handleCaptureActiveTab}
            onSaveClip={handleSaveClip}
            captureStatus={captureStatus}
          />
        ) : activeTab === "vault" ? (
          <VaultLibrary
            clips={clips}
            filenamePattern={settings.filenamePattern}
            onDeleteClip={handleDeleteClip}
            onUpdateClip={handleUpdateClip}
            onImportClips={handleImportClips}
          />
        ) : (
          <RulesPanel settings={settings} onUpdateSettings={handleUpdateSettings} />
        )}
      </main>
    </div>
  );
}
