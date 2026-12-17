import { describe, expect, it } from "vitest";
import { DEMO_ARTICLES } from "../core/demos";
import { extractReadableContent, resolveAbsoluteUrl } from "../core/readability";

describe("readability purification engine", () => {
  it("strips navbars, cookie banners, sidebars, ads, and footers while preserving article content", () => {
    const rustDemo = DEMO_ARTICLES[0];
    const result = extractReadableContent({
      html: rustDemo.html,
      url: rustDemo.url,
      mode: "article",
      stripNoise: true,
    });

    expect(result.metadata.title).toBe("Zero-Drop Graceful Shutdown in Tokio");
    expect(result.metadata.author).toBe("Linnea Park");
    expect(result.metadata.domain).toBe("systems.dev");
    expect(result.metadata.publishedAt).toBe("2026-11-18");

    expect(result.cleanedHtml).toContain("CancellationToken");
    expect(result.cleanedHtml).not.toContain("47 cookies");
    expect(result.cleanedHtml).not.toContain("Cloud GPU clusters");
    expect(result.cleanedHtml).not.toContain("Subscribe to our weekly Rust newsletter");
    expect(result.stats.removedNodesCount).toBeGreaterThanOrEqual(4);
    expect(result.stats.noiseRemovedPct).toBeGreaterThan(15);
    expect(result.stats.codeBlockCount).toBe(2);
    expect(result.headings.map((h) => h.text)).toEqual([
      "1. Wiring the Shutdown Signal",
      "2. Cargo Dependencies",
      "3. Drain Guarantees",
    ]);
  });

  it("resolves relative anchor hrefs and image src/data-src against canonical URL", () => {
    const html = `
      <html>
        <head><link rel="canonical" href="https://docs.example.org/guides/intro/page.html" /></head>
        <body>
          <article>
            <h1>Guide</h1>
            <p>Read the <a href="../api/core">API docs</a> and view the diagram.</p>
            <img data-src="/img/architecture.png" alt="Arch" />
          </article>
        </body>
      </html>
    `;
    const result = extractReadableContent({
      html,
      url: "https://mirror.example.org/temp",
    });

    expect(result.cleanedHtml).toContain('href="https://docs.example.org/guides/api/core"');
    expect(result.cleanedHtml).toContain('src="https://docs.example.org/img/architecture.png"');
    expect(resolveAbsoluteUrl("#section-2", "https://docs.example.org/a")).toBe("#section-2");
  });

  it("applies custom CSS exclusion selectors safely and ignores malformed selectors", () => {
    const html = `
      <article>
        <h1>Custom Strip</h1>
        <div class="sponsor-box">Buy our course!</div>
        <p>Core engineering content that must stay intact for readers.</p>
      </article>
    `;
    const result = extractReadableContent({
      html,
      url: "https://blog.test/post",
      customExcludeSelectors: [".sponsor-box", "div[invalid==="],
    });

    expect(result.cleanedHtml).not.toContain("Buy our course!");
    expect(result.cleanedHtml).toContain("Core engineering content");
  });
});
