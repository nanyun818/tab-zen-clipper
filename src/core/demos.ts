import type { DemoArticle, SavedClip } from "../types/clipper";
import { clipHtmlToMarkdown } from "./markdown";

export const DEMO_ARTICLES: DemoArticle[] = [
  {
    id: "rust-tokio-graceful",
    label: "Rust Async Systems Blog",
    badge: "Code Fences + Noise Pruning",
    url: "https://systems.dev/blog/tokio-graceful-shutdown",
    description: "Messy tech blog packed with navbars, cookie banners, promo sidebars, copy buttons & Rust/TOML blocks.",
    html: `<!doctype html>
<html>
<head>
  <title>Zero-Drop Graceful Shutdown in Tokio — Systems.dev</title>
  <meta name="author" content="Linnea Park" />
  <meta property="og:site_name" content="Systems.dev" />
  <meta property="article:published_time" content="2026-11-18T09:30:00Z" />
  <link rel="canonical" href="https://systems.dev/blog/tokio-graceful-shutdown" />
</head>
<body>
  <header class="site-header">
    <nav role="navigation">
      <a href="/">Home</a> <a href="/articles">Articles</a> <a href="/pricing">Pro</a> <a href="/login">Sign In</a>
    </nav>
  </header>
  <div class="cookie-banner">We use 47 cookies to personalize ads. <button>Accept All</button></div>
  <div class="layout">
    <main>
      <article class="post-content">
        <h1>Zero-Drop Graceful Shutdown in Tokio</h1>
        <p>When deploying high-throughput Rust services behind a load balancer, abrupt <code>SIGTERM</code> termination drops in-flight HTTP requests and leaves half-flushed WAL buffers on disk.</p>
        <div class="callout" data-callout="tip">
          <p>Combine <strong>CancellationToken</strong> with a <strong>TaskTracker</strong> so every spawned worker drains deterministically before the process exits.</p>
        </div>
        <h2>1. Wiring the Shutdown Signal</h2>
        <p>Install a dedicated signal watcher and broadcast cancellation across accept loops and background queues. See the <a href="/docs/task-tracker">TaskTracker reference</a> for timeout bounds.</p>
        <pre><button class="copy-btn">Copy</button><code class="language-rs">use tokio::signal;
use tokio_util::sync::CancellationToken;

pub async fn watch_signals(token: CancellationToken) {
    let ctrl_c = async {
        signal::ctrl_c().await.expect("ctrl_c handler");
    };
    ctrl_c.await;
    token.cancel();
}</code></pre>
        <h2>2. Cargo Dependencies</h2>
        <pre data-lang="toml"><code>[dependencies]
tokio = { version = "1.43", features = ["full"] }
tokio-util = { version = "0.7", features = ["rt"] }</code></pre>
        <h2>3. Drain Guarantees</h2>
        <ul>
          <li><input type="checkbox" checked /> Stop accepting new TCP connections immediately</li>
          <li><input type="checkbox" checked /> Flush telemetry spans and database pools</li>
          <li><input type="checkbox" /> Enforce a hard 15s Kubernetes termination grace period</li>
        </ul>
        <p><img src="/assets/tokio-drain-flow.png" alt="Tokio graceful drain lifecycle diagram" /></p>
      </article>
    </main>
    <aside class="sidebar">
      <div class="newsletter-box">Subscribe to our weekly Rust newsletter! Enter email...</div>
      <div class="ad-slot">Sponsored: Cloud GPU clusters at 50% off!</div>
    </aside>
  </div>
  <footer>Copyright 2026 Systems.dev · Privacy · Terms · Twitter · RSS</footer>
</body>
</html>`,
  },
  {
    id: "attention-rope-notes",
    label: "ML Paper & KaTeX Math Notes",
    badge: "LaTeX + GFM Tables",
    url: "https://mlnotes.org/posts/rotary-position-embeddings",
    description: "Research explainer with KaTeX math annotations, GFM complexity table & Python PyTorch snippet.",
    html: `<!doctype html>
<html>
<head>
  <title>Intuition Behind Rotary Position Embeddings (RoPE) | ML Notes</title>
  <meta name="author" content="Dr. K. Watanabe" />
  <meta property="og:site_name" content="ML Notes" />
  <meta property="article:published_time" content="2026-10-04" />
</head>
<body>
  <nav class="navbar"><a href="/">ML Notes</a> <a href="/archive">Archive</a></nav>
  <article class="markdown-body">
    <h1>Intuition Behind Rotary Position Embeddings (RoPE)</h1>
    <p>Instead of adding absolute positional vectors to token embeddings, RoPE rotates query and key subspaces by an angle proportional to token position <span class="katex"><math><semantics><annotation encoding="application/x-tex">m</annotation></semantics></math></span>.</p>
    <div class="katex-display"><math><semantics><annotation encoding="application/x-tex">\\langle R_{\\Theta, m} q, R_{\\Theta, n} k \\rangle = q^\\top R_{\\Theta, n - m} k</annotation></semantics></math></div>
    <h2>Positional Encoding Comparison</h2>
    <table>
      <thead>
        <tr><th>Method</th><th>Relative Distance</th><th>Length Extrapolation</th><th>KV Cache Friendly</th></tr>
      </thead>
      <tbody>
        <tr><td>Sinusoidal</td><td>Indirect</td><td>Moderate</td><td>Yes</td></tr>
        <tr><td>ALiBi</td><td>Linear Bias</td><td>Strong</td><td>Yes</td></tr>
        <tr><td>RoPE + YaRN</td><td>Exact Rotation</td><td>Very Strong</td><td>Yes</td></tr>
      </tbody>
    </table>
    <h2>Minimal PyTorch Rotation Helper</h2>
    <pre><code class="hljs language-py">def rotate_half(x):
    x1, x2 = x.chunk(2, dim=-1)
    return torch.cat((-x2, x1), dim=-1)</code></pre>
    <div class="markdown-alert markdown-alert-warning">
      <p>Remember to scale base frequency theta when extending context beyond the pretraining window.</p>
    </div>
  </article>
  <div class="related-posts">You may also like: 10 things you missed about attention...</div>
</body>
</html>`,
  },
  {
    id: "chrome-mv3-docs",
    label: "Browser Extension MV3 Guide",
    badge: "Docs + Callouts",
    url: "https://docs.webext.io/guides/side-panel-mv3",
    description: "Technical documentation page with admonition banners, relative doc links & TypeScript code.",
    html: `<!doctype html>
<html>
<head>
  <title>Building Offline-First Side Panels in Chrome MV3 — WebExt Docs</title>
  <meta name="author" content="WebExt Core Team" />
  <meta property="og:site_name" content="WebExt Docs" />
  <meta property="article:published_time" content="2026-12-02" />
</head>
<body>
  <div class="topbar">Search docs... Ctrl+K</div>
  <main role="main" class="docs">
    <h1>Building Offline-First Side Panels in Chrome MV3</h1>
    <p>The <code>chrome.sidePanel</code> API lets extensions render persistent companion workspaces alongside any tab without injecting fragile overlay DOM into host pages.</p>
    <div class="admonition admonition-important">
      <p>Keep your content script lightweight and run heavy HTML parsing inside the extension side panel or popup context.</p>
    </div>
    <h2>Registering Context Menus</h2>
    <pre><code class="language-ts">chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({
    id: "clip-page",
    title: "Clip Page to Markdown",
    contexts: ["page", "selection"],
  });
});</code></pre>
    <h2>Storage Quotas</h2>
    <p>Use <a href="../api/storage-local">chrome.storage.local</a> for multi-megabyte offline clipping vaults and <del>avoid synchronous localStorage</del> inside service workers.</p>
  </main>
  <div class="share-buttons">Share on X · Share on Hacker News</div>
</body>
</html>`,
  },
  {
    id: "zh-sqlite-fts5-perf",
    label: "中文工程深度长文",
    badge: "CJK FTS + 架构实践",
    url: "https://tech.archnote.cn/posts/local-first-search-architecture",
    description: "中文技术长文，包含噪声侧边栏、代码块与中英混排搜索验证场景。",
    html: `<!doctype html>
<html>
<head>
  <title>本地优先应用的全文检索与索引架构实践 | ArchNote</title>
  <meta name="author" content="陈思远" />
  <meta property="og:site_name" content="ArchNote 工程笔记" />
  <meta property="article:published_time" content="2026-12-10" />
</head>
<body>
  <header class="site-header"><nav><a href="/">首页</a><a href="/tags">专栏</a></nav></header>
  <div class="promo">双十二限时会员买一送一！</div>
  <article class="prose">
    <h1>本地优先应用的全文检索与索引架构实践</h1>
    <p>在 Local-First 桌面工具与浏览器插件中，用户期望在离线状态下也能以毫秒级速度检索数千篇技术剪藏。核心挑战在于同时兼顾英文代码标识符与中文短语分词。</p>
    <h2>核心分词策略</h2>
    <p>将英文标识符保留词干，同时对中文连续片段切分单字（Unigram）与双字（Bigram），配合 BM25 饱和权重即可在纯前端实现高召回率检索。</p>
    <pre><code class="language-typescript">export function scoreField(tf: number, idf: number): number {
  const saturated = (tf * 2.2) / (tf + 1.2);
  return saturated * (idf + 0.6);
}</code></pre>
    <h2>Obsidian 双向链接导出</h2>
    <p>导出时自动生成包含 <code>[[wikilinks]]</code> 的 <code>INDEX.md</code> 知识索引页，即可无缝融入 Obsidian 知识库。</p>
  </article>
  <div class="comment-list">评论区加载中...</div>
</body>
</html>`,
  },
];

export function createStarterClips(): SavedClip[] {
  const seedDates = ["2026-12-16T10:15:00.000Z", "2026-12-15T18:40:00.000Z", "2026-12-14T09:20:00.000Z"];
  return DEMO_ARTICLES.slice(0, 3).map((article, idx) => {
    const clippedAt = seedDates[idx] || new Date().toISOString();
    const res = clipHtmlToMarkdown(
      article.html,
      article.url,
      {
        mode: "article",
        template: "obsidian",
        includeFrontmatter: true,
        includeImages: true,
        preserveLinks: true,
        stripNoise: true,
        customExcludeSelectors: [],
      },
      { clippedAt: clippedAt.slice(0, 10) }
    );

    return {
      id: `starter-${article.id}`,
      title: res.metadata.title,
      url: res.metadata.canonicalUrl,
      domain: res.metadata.domain,
      author: res.metadata.author,
      siteName: res.metadata.siteName,
      publishedAt: res.metadata.publishedAt,
      clippedAt,
      tags: res.suggestedTags,
      notes: "",
      template: "obsidian",
      markdownBody: res.markdownBody,
      fullMarkdown: res.fullMarkdown,
      wordCount: res.stats.wordCount,
      readingTimeMin: res.stats.readingTimeMin,
      codeLanguages: res.stats.codeLanguages,
      headings: res.headings,
    };
  });
}
