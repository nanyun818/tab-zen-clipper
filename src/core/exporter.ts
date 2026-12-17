import JSZip from "jszip";
import type { FilenamePattern, SavedClip } from "../types/clipper";

export function slugifyFilename(input: string, maxLen = 64): string {
  const cleaned = input
    .trim()
    .toLowerCase()
    .replace(/[<>:"/\\|?*]+/g, "")
    .replace(/[\s_]+/g, "-")
    .replace(/[^a-z0-9\u4e00-\u9fff-]/g, "")
    .replace(/-{2,}/g, "-")
    .replace(/^-|-$/g, "");

  return (cleaned || "untitled-clip").slice(0, maxLen).replace(/-$/, "");
}

export function buildClipFilename(
  clip: Pick<SavedClip, "title" | "clippedAt" | "domain">,
  pattern: FilenamePattern = "date-slug"
): string {
  const datePart = (clip.clippedAt || new Date().toISOString()).slice(0, 10);
  const slug = slugifyFilename(clip.title);
  const domainSlug = slugifyFilename(clip.domain || "web", 24);

  if (pattern === "slug") return `${slug}.md`;
  if (pattern === "domain-slug") return `${domainSlug}-${slug}.md`;
  return `${datePart}-${slug}.md`;
}

export function buildObsidianIndexMarkdown(
  clips: SavedClip[],
  fileNames: Map<string, string>
): string {
  const byTag = new Map<string, SavedClip[]>();
  for (const clip of clips) {
    const tags = clip.tags.length > 0 ? clip.tags : ["untagged"];
    for (const tag of tags) {
      const list = byTag.get(tag) || [];
      list.push(clip);
      byTag.set(tag, list);
    }
  }

  const lines: string[] = [
    "---",
    'title: "TabZen Clipper Vault Index"',
    `exported_at: "${new Date().toISOString().slice(0, 10)}"`,
    `total_clips: ${clips.length}`,
    "tags:",
    "  - moc",
    "  - tabzen-vault",
    "---",
    "",
    "# TabZen Clipper Vault — Map of Content",
    "",
    `> Exported **${clips.length}** clean Markdown clips from TabZen Clipper.`,
    "",
    "## All Clips",
    "",
    "| Date | Clip | Domain | Tags | Read |",
    "| :--- | :--- | :--- | :--- | :--- |",
  ];

  for (const clip of clips) {
    const fname = (fileNames.get(clip.id) || buildClipFilename(clip)).replace(/\.md$/, "");
    const tagStr = clip.tags.map((t) => `#${t}`).join(" ");
    lines.push(
      `| ${clip.clippedAt.slice(0, 10)} | [[clips/${fname}\\|${clip.title.replace(/\|/g, "-")}]] | ${clip.domain} | ${tagStr} | ${clip.readingTimeMin} min |`
    );
  }

  lines.push("", "## Browse by Tag", "");
  for (const [tag, tagClips] of Array.from(byTag.entries()).sort((a, b) => b[1].length - a[1].length)) {
    lines.push(`### #${tag} (${tagClips.length})`, "");
    for (const clip of tagClips) {
      const fname = (fileNames.get(clip.id) || buildClipFilename(clip)).replace(/\.md$/, "");
      lines.push(`- [[clips/${fname}|${clip.title}]] — *${clip.domain}*`);
    }
    lines.push("");
  }

  return lines.join("\n");
}

export async function exportObsidianVaultZip(
  clips: SavedClip[],
  pattern: FilenamePattern = "date-slug"
): Promise<Uint8Array> {
  const zip = new JSZip();
  const clipsFolder = zip.folder("clips");
  const usedNames = new Set<string>();
  const fileNames = new Map<string, string>();

  for (const clip of clips) {
    let baseName = buildClipFilename(clip, pattern);
    let counter = 2;
    while (usedNames.has(baseName)) {
      baseName = baseName.replace(/\.md$/, `-${counter}.md`);
      counter++;
    }
    usedNames.add(baseName);
    fileNames.set(clip.id, baseName);

    const content = clip.notes.trim()
      ? `${clip.fullMarkdown.trim()}\n\n## Personal Notes\n\n${clip.notes.trim()}\n`
      : clip.fullMarkdown;
    clipsFolder?.file(baseName, content);
  }

  zip.file("INDEX.md", buildObsidianIndexMarkdown(clips, fileNames));

  return zip.generateAsync({ type: "uint8array" });
}

export function serializeVaultBackup(clips: SavedClip[]): string {
  return JSON.stringify(
    {
      schema: "tabzen-clipper-vault@1",
      exportedAt: new Date().toISOString(),
      count: clips.length,
      clips,
    },
    null,
    2
  );
}

export function parseVaultBackup(jsonText: string): SavedClip[] {
  const parsed = JSON.parse(jsonText) as unknown;
  const list = Array.isArray(parsed)
    ? parsed
    : parsed && typeof parsed === "object" && Array.isArray((parsed as { clips?: unknown }).clips)
      ? (parsed as { clips: unknown[] }).clips
      : null;

  if (!list) {
    throw new Error("Invalid TabZen vault backup format: expected a clips array.");
  }

  const valid: SavedClip[] = [];
  for (const item of list) {
    if (!item || typeof item !== "object") continue;
    const obj = item as Partial<SavedClip>;
    if (!obj.title || !obj.fullMarkdown) continue;
    valid.push({
      id: obj.id || `clip-${Math.random().toString(36).slice(2, 10)}`,
      title: String(obj.title),
      url: String(obj.url || ""),
      domain: String(obj.domain || "imported"),
      author: String(obj.author || ""),
      siteName: String(obj.siteName || obj.domain || "imported"),
      publishedAt: String(obj.publishedAt || ""),
      clippedAt: String(obj.clippedAt || new Date().toISOString()),
      tags: Array.isArray(obj.tags) ? obj.tags.map(String) : [],
      notes: String(obj.notes || ""),
      template: obj.template === "notion" || obj.template === "minimal" ? obj.template : "obsidian",
      markdownBody: String(obj.markdownBody || obj.fullMarkdown),
      fullMarkdown: String(obj.fullMarkdown),
      wordCount: Number(obj.wordCount || 100),
      readingTimeMin: Number(obj.readingTimeMin || 1),
      codeLanguages: Array.isArray(obj.codeLanguages) ? obj.codeLanguages.map(String) : [],
      headings: Array.isArray(obj.headings) ? obj.headings : [],
    });
  }
  return valid;
}

export function triggerBrowserDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
