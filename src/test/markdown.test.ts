import { describe, expect, it } from "vitest";
import { DEMO_ARTICLES } from "../core/demos";
import { clipHtmlToMarkdown } from "../core/markdown";
import type { ClipOptions } from "../types/clipper";

const BASE_OPTS: ClipOptions = {
  mode: "article",
  template: "obsidian",
  includeFrontmatter: true,
  includeImages: true,
  preserveLinks: true,
  stripNoise: true,
  customExcludeSelectors: [],
};

describe("markdown conversion engine", () => {
  it("preserves code fence languages, strips copy buttons, converts task lists & callouts", () => {
    const rustDemo = DEMO_ARTICLES[0];
    const res = clipHtmlToMarkdown(rustDemo.html, rustDemo.url, BASE_OPTS, {
      clippedAt: "2026-12-17",
    });

    expect(res.stats.codeLanguages).toEqual(["rust", "toml"]);
    expect(res.fullMarkdown).toContain("```rust\nuse tokio::signal;");
    expect(res.fullMarkdown).toContain("```toml\n[dependencies]");
    expect(res.fullMarkdown).not.toContain("Copy\nuse tokio");
    expect(res.fullMarkdown).toContain("> [!TIP]");
    expect(res.fullMarkdown).toContain("- [x] Stop accepting new TCP connections immediately");
    expect(res.fullMarkdown).toContain("- [ ] Enforce a hard 15s Kubernetes termination grace period");
    expect(res.fullMarkdown).toContain(
      "![Tokio graceful drain lifecycle diagram](https://systems.dev/assets/tokio-drain-flow.png)"
    );
    expect(res.fullMarkdown).toContain("clipped: 2026-12-17");
  });

  it("converts KaTeX inline/display math annotations and GFM tables cleanly", () => {
    const mathDemo = DEMO_ARTICLES[1];
    const res = clipHtmlToMarkdown(mathDemo.html, mathDemo.url, BASE_OPTS);

    expect(res.markdownBody).toContain("$m$");
    expect(res.markdownBody).toContain("$$");
    expect(res.markdownBody).toContain("R_{\\Theta, m}");
    expect(res.markdownBody).toContain("| Method | Relative Distance | Length Extrapolation | KV Cache Friendly |");
    expect(res.markdownBody).toContain("| RoPE + YaRN | Exact Rotation | Very Strong | Yes |");
    expect(res.markdownBody).toContain("```python\ndef rotate_half(x):");
    expect(res.markdownBody).toContain("> [!WARNING]");
  });

  it("supports Notion and Minimal templates plus image/link stripping options", () => {
    const mv3Demo = DEMO_ARTICLES[2];
    const notionRes = clipHtmlToMarkdown(mv3Demo.html, mv3Demo.url, {
      ...BASE_OPTS,
      template: "notion",
      includeImages: false,
      preserveLinks: false,
    });

    expect(notionRes.fullMarkdown).not.toMatch(/^---/);
    expect(notionRes.fullMarkdown).toContain("> **Source:** [docs.webext.io]");
    expect(notionRes.markdownBody).toContain("~~avoid synchronous localStorage~~");
    expect(notionRes.markdownBody).not.toContain("](https://docs.webext.io/api/storage-local)");

    const minimalRes = clipHtmlToMarkdown(mv3Demo.html, mv3Demo.url, {
      ...BASE_OPTS,
      template: "minimal",
    });
    expect(minimalRes.fullMarkdown).toContain("> Source: https://docs.webext.io/guides/side-panel-mv3");
  });
});
