# TabZen Clipper

> **Chrome / Edge Manifest V3 Web Clipper & Offline Full-Text Markdown Vault**  
> 一键将任意技术博客、官方文档或学术笔记净化为高保真 Markdown（保留代码高亮语言、KaTeX 公式、GFM 表格与绝对图片链接），内置本地中英双语全文检索库，并支持一键打包导出 Obsidian Vault (`.zip`) 与 Notion 友好格式。

[![Manifest V3](https://img.shields.io/badge/Chrome%20%2F%20Edge-Manifest%20V3-0d9488?style=flat-square)](#install-as-chrome--edge-extension-mv3)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.9-3178c6?style=flat-square)](#tech-stack)
[![React 19](https://img.shields.io/badge/React-19-087ea4?style=flat-square)](#tech-stack)
[![License: MIT](https://img.shields.io/badge/License-MIT-stone?style=flat-square)](./LICENSE)

---

## Why TabZen Clipper? / 为什么做 TabZen Clipper？

Most web clippers either dump noisy navbars/cookie banners/copy-buttons into broken Markdown, or lock your reading archive behind a cloud subscription. **TabZen Clipper** runs 100% locally inside Chrome/Edge (Manifest V3 Side Panel & Popup) and also doubles as a standalone browser playground where you can drop `.html` files or test realistic technical articles out of the box—no account, no cloud server, no paid API key.

市面上许多网页剪藏插件要么把导航栏、广告侧边栏和“Copy”按钮一股脑塞进杂乱的 Markdown，要么强绑定云端账号订阅。**TabZen Clipper** 是一款纯本地优先的开源 Chrome / Edge（Manifest V3）浏览器扩展与离线知识库：无云端追踪、无需付费 API Key，开箱即内置 4 篇典型技术网页样例与真实 `.html` 拖拽解析体验。

### Core Highlights / 核心亮点

- **DOM Readability Purification Engine（智能正文提纯）**：启发式容器评分 + 噪声裁剪，自动剔除导航栏、Cookie 横幅、侧边栏广告、订阅弹窗、评论区与自定义 CSS 选择器；自动将相对路径 `<a href>` 与 `<img data-src>` 补全为绝对 URL。
- **Developer-Grade Markdown Conversion（面向开发者的 Markdown 引擎）**：基于 Turndown 扩展，精准识别 Prism / Highlight.js / GitHub 代码块语言（`language-rs`, `hljs language-py`, `data-lang` 等）并剥离行号与 Copy 按钮；完整保留 **KaTeX / MathJax LaTeX 公式**、**GFM 表格**、**任务清单**与 **Callout 提示框（`> [!TIP]` / `> [!WARNING]`）**。
- **3 Export Templates（三套导出模板）**：
  - **Obsidian**：标准 YAML Frontmatter（`source`, `author`, `clipped`, `reading_time`, `tags`）+ 批量导出含 `INDEX.md`（`[[wikilinks]]` 知识索引页）的 `.zip` 知识库包。
  - **Notion**：简洁元数据引用头，直接粘贴进 Notion 即刻呈现清晰结构。
  - **Minimal**：极简纯正文 + 原文链接。
- **Offline Bilingual Full-Text Search（本地中英全文检索）**：针对英文代码标识符与中文 Unigram/Bigram 双分词，配合 BM25 饱和打分、标签筛选、域名筛选与上下文高亮摘要，全离线毫秒级检索。
- **Dual Mode（插件 + 游乐场双模运行）**：编译后可直接加载至 Chrome / Edge（支持右键菜单、Side Panel、`Alt+Shift+M` 快捷键、`chrome.storage.local` 持久化）；亦可直接 `pnpm dev` 在普通浏览器中拖入本地 `.html` 或粘贴 HTML 即时体验。

---

## Architecture / 核心架构

```mermaid
flowchart LR
    subgraph Browser["Chrome / Edge MV3 Extension (or Standalone Web Playground)"]
        CS["content.ts<br/>Lightweight DOM & Selection Serializer"]
        BG["background.ts<br/>Service Worker (Context Menus / Alt+Shift+M / SidePanel)"]
        UI["React 19 Workbench<br/>Clip Studio · Local Vault · Rules & MV3"]
    end

    subgraph Engine["Local Purification & Knowledge Engine (src/core)"]
        RD["readability.ts<br/>DOM Noise Pruning · Container Scorer · URL Resolver"]
        MD["markdown.ts<br/>Turndown · Code Fence Detector · KaTeX · GFM Tables · Callouts"]
        FTS["search.ts<br/>Latin + CJK Tokenizer · BM25 Ranking · Facets"]
        EXP["exporter.ts<br/>Obsidian ZIP + INDEX.md MOC · JSON Backup"]
    end

    STORE[("chrome.storage.local<br/>(fallback: localStorage)")]

    CS -->|"Raw DOM / Selection HTML"| BG
    BG -->|"Pending Capture"| STORE
    UI -->|"Clip Active Tab / Drop .html"| RD
    RD --> MD
    MD --> UI
    UI <--> STORE
    STORE --> FTS
    STORE --> EXP
```

---

## Quick Start / 快速开始

### 1. Run Standalone Web Playground / 浏览器游乐场快速体验

```bash
pnpm install
pnpm dev
```

Open the local Vite URL in your browser to test the built-in technical articles, switch between **Obsidian / Notion / Minimal** templates, drag & drop any saved `.html` webpage, and search/export your local vault immediately.

### 2. Install as Chrome / Edge Extension (MV3) / 安装为 Chrome / Edge 浏览器插件

```bash
pnpm install
pnpm run build
```

1. Open `chrome://extensions` (or `edge://extensions`) in your browser.
2. Enable **Developer mode** (开发者模式).
3. Click **Load unpacked** (加载已解压的扩展程序) and select the generated `dist/` folder.
4. Visit any technical blog or docs site, then click the **TabZen Clipper** toolbar icon, press `Alt+Shift+M` (`Cmd+Shift+M` on macOS), or right-click → **Clip Page / Selection to TabZen Markdown**.

---

## Tech Stack / 技术栈

- **Extension Platform**: Chrome / Edge Manifest V3 (`sidePanel`, `action`, `scripting`, `contextMenus`, `storage`, `commands`)
- **Frontend**: TypeScript 5.9, React 19, Vite 6, Tailwind CSS 4, Lucide Icons
- **Core Processing**: Turndown, Marked, DOMPurify, JSZip
- **Testing**: Vitest 3, Testing Library, JSDOM

---

## Build & Test Verification / 真实构建与测试实录

Verified locally with TypeScript strict checking (`tsc -b`), multi-entry MV3 production bundling (`vite build`), and 13 automated Vitest unit & integration tests across 5 suites:

```text
> tab-zen-clipper@0.1.0 build
> tsc -b && vite build

vite v6.4.6 building for production...
✓ 1648 modules transformed.
dist/index.html                   0.53 kB │ gzip:   0.36 kB
dist/assets/index-C9bg99_Z.css   27.04 kB │ gzip:   5.84 kB
dist/content.js                   0.63 kB │ gzip:   0.42 kB
dist/background.js                1.66 kB │ gzip:   0.83 kB
dist/assets/index-BJnadYrY.js   488.70 kB │ gzip: 152.47 kB
✓ built in 7.11s

> tab-zen-clipper@0.1.0 test
> vitest run

 ✓ src/test/readability.test.ts (3 tests)
 ✓ src/test/markdown.test.ts (3 tests)
 ✓ src/test/search.test.ts (3 tests)
 ✓ src/test/exporter.test.ts (3 tests)
 ✓ src/test/app.test.tsx (1 test)

 Test Files  5 passed (5)
      Tests  13 passed (13)
```

---

## License

MIT © 2026 [nanyun818](https://github.com/nanyun818)
