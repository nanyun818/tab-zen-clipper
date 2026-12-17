import type { RawPageCapture } from "../types/clipper";

export function isChromeExtensionContext(): boolean {
  return (
    typeof chrome !== "undefined" &&
    Boolean(chrome.runtime?.id) &&
    Boolean(chrome.tabs?.query)
  );
}

export async function captureActiveTab(selectionOnly = false): Promise<RawPageCapture> {
  if (!isChromeExtensionContext()) {
    throw new Error("Active tab capture requires running inside Chrome or Edge as a Manifest V3 extension.");
  }

  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.id) {
    throw new Error("No active browser tab found.");
  }

  if (tab.url && /^(chrome|edge|about|chrome-extension):/i.test(tab.url)) {
    throw new Error("Browser internal pages cannot be clipped. Switch to any http(s) webpage.");
  }

  try {
    const response = (await chrome.tabs.sendMessage(tab.id, {
      type: "TABZEN_CAPTURE_DOM",
      selectionOnly,
    })) as RawPageCapture | undefined;

    if (response?.html) {
      return response;
    }
  } catch {
    // Fall through to chrome.scripting injection
  }

  const results = await chrome.scripting.executeScript({
    target: { tabId: tab.id },
    func: (onlySel: boolean) => {
      let selectionHtml = "";
      const sel = window.getSelection();
      if (sel && sel.rangeCount > 0 && !sel.isCollapsed) {
        const div = document.createElement("div");
        for (let i = 0; i < sel.rangeCount; i++) {
          div.appendChild(sel.getRangeAt(i).cloneContents());
        }
        selectionHtml = div.innerHTML;
      }
      return {
        title: document.title || "Untitled Page",
        url: window.location.href,
        html: onlySel && selectionHtml.trim() ? selectionHtml : document.documentElement.outerHTML,
        selectionHtml,
        capturedAt: new Date().toISOString(),
      };
    },
    args: [selectionOnly],
  });

  const payload = results[0]?.result as RawPageCapture | undefined;
  if (!payload?.html) {
    throw new Error("Unable to extract DOM from the active tab.");
  }
  return payload;
}
