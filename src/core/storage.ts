import type { ClipperSettings, RawPageCapture, SavedClip } from "../types/clipper";
import { createStarterClips } from "./demos";

const CLIPS_KEY = "tabzen_clips_v1";
const SETTINGS_KEY = "tabzen_settings_v1";
const PENDING_CAPTURE_KEY = "tabzen_pending_capture_v1";

export const DEFAULT_SETTINGS: ClipperSettings = {
  defaultTemplate: "obsidian",
  filenamePattern: "date-slug",
  includeFrontmatter: true,
  includeImages: true,
  preserveLinks: true,
  stripNoise: true,
  customExcludeSelectors: [".promo-banner", ".table-of-contents"],
  theme: "light",
};

function hasChromeStorage(): boolean {
  return (
    typeof chrome !== "undefined" &&
    Boolean(chrome.storage) &&
    Boolean(chrome.storage.local)
  );
}

async function readKey<T>(key: string): Promise<T | null> {
  if (hasChromeStorage()) {
    return new Promise((resolve) => {
      chrome.storage.local.get([key], (result) => {
        resolve((result[key] as T | undefined) ?? null);
      });
    });
  }
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

async function writeKey<T>(key: string, value: T): Promise<void> {
  if (hasChromeStorage()) {
    return new Promise((resolve) => {
      chrome.storage.local.set({ [key]: value }, () => resolve());
    });
  }
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore quota errors in restricted sandboxes
  }
}

async function removeKey(key: string): Promise<void> {
  if (hasChromeStorage()) {
    return new Promise((resolve) => {
      chrome.storage.local.remove([key], () => resolve());
    });
  }
  try {
    window.localStorage.removeItem(key);
  } catch {
    // Ignore
  }
}

export async function loadClips(): Promise<SavedClip[]> {
  const stored = await readKey<SavedClip[]>(CLIPS_KEY);
  if (stored && Array.isArray(stored)) {
    return stored;
  }
  const starters = createStarterClips();
  await writeKey(CLIPS_KEY, starters);
  return starters;
}

export async function saveClips(clips: SavedClip[]): Promise<void> {
  await writeKey(CLIPS_KEY, clips);
}

export async function loadSettings(): Promise<ClipperSettings> {
  const stored = await readKey<Partial<ClipperSettings>>(SETTINGS_KEY);
  if (!stored) return { ...DEFAULT_SETTINGS };
  return {
    ...DEFAULT_SETTINGS,
    ...stored,
    customExcludeSelectors: Array.isArray(stored.customExcludeSelectors)
      ? stored.customExcludeSelectors
      : DEFAULT_SETTINGS.customExcludeSelectors,
  };
}

export async function saveSettings(settings: ClipperSettings): Promise<void> {
  await writeKey(SETTINGS_KEY, settings);
}

export async function consumePendingCapture(): Promise<RawPageCapture | null> {
  const pending = await readKey<RawPageCapture>(PENDING_CAPTURE_KEY);
  if (pending) {
    await removeKey(PENDING_CAPTURE_KEY);
  }
  return pending;
}
