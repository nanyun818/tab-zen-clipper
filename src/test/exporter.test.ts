import JSZip from "jszip";
import { describe, expect, it } from "vitest";
import { createStarterClips } from "../core/demos";
import {
  buildClipFilename,
  exportObsidianVaultZip,
  parseVaultBackup,
  serializeVaultBackup,
  slugifyFilename,
} from "../core/exporter";

describe("vault exporter & backup serialization", () => {
  it("slugifies cross-platform filenames cleanly across patterns", () => {
    expect(slugifyFilename("Zero-Drop: Graceful Shutdown? / Tokio!")).toBe(
      "zero-drop-graceful-shutdown-tokio"
    );

    const sample = {
      title: "RoPE Intuition",
      clippedAt: "2026-12-17T12:00:00Z",
      domain: "mlnotes.org",
    };
    expect(buildClipFilename(sample, "date-slug")).toBe("2026-12-17-rope-intuition.md");
    expect(buildClipFilename(sample, "slug")).toBe("rope-intuition.md");
    expect(buildClipFilename(sample, "domain-slug")).toBe("mlnotesorg-rope-intuition.md");
  });

  it("packages clips into a valid Obsidian ZIP archive with INDEX.md MOC and deduplicated filenames", async () => {
    const starters = createStarterClips();
    const duplicate = { ...starters[0], id: "dup-clip", notes: "Check section 2 before prod rollout." };
    const zipBytes = await exportObsidianVaultZip([...starters, duplicate], "date-slug");

    const loaded = await JSZip.loadAsync(zipBytes);
    const indexMd = await loaded.file("INDEX.md")?.async("string");
    expect(indexMd).toBeTruthy();
    expect(indexMd).toContain("TabZen Clipper Vault — Map of Content");
    expect(indexMd).toContain("[[clips/");
    expect(indexMd).toContain("## Browse by Tag");

    const clipFiles = Object.keys(loaded.files).filter((k) => k.startsWith("clips/") && k.endsWith(".md"));
    expect(clipFiles).toHaveLength(starters.length + 1);
    expect(clipFiles.some((f) => f.endsWith("-2.md"))).toBe(true);

    const dupContent = await loaded.file(clipFiles.find((f) => f.endsWith("-2.md"))!)?.async("string");
    expect(dupContent).toContain("## Personal Notes");
    expect(dupContent).toContain("Check section 2 before prod rollout.");
  });

  it("round-trips JSON vault backups safely", () => {
    const starters = createStarterClips();
    const json = serializeVaultBackup(starters);
    const restored = parseVaultBackup(json);
    expect(restored).toHaveLength(starters.length);
    expect(restored[0].title).toBe(starters[0].title);
    expect(() => parseVaultBackup('{"bad":true}')).toThrow(/Invalid TabZen vault backup/);
  });
});
