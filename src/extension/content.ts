/**
 * TabZen Clipper — Chrome / Edge Manifest V3 Content Script.
 * Lightweight DOM & selection serializer with zero external runtime imports.
 */
(() => {
  function serializeSelectionHtml(): string {
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0 || sel.isCollapsed) return "";
    const container = document.createElement("div");
    for (let i = 0; i < sel.rangeCount; i++) {
      container.appendChild(sel.getRangeAt(i).cloneContents());
    }
    return container.innerHTML;
  }

  if (typeof chrome !== "undefined" && chrome.runtime?.onMessage) {
    chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
      if (message?.type !== "TABZEN_CAPTURE_DOM") return false;
      const selectionHtml = serializeSelectionHtml();
      const useSelection = Boolean(message.selectionOnly && selectionHtml.trim());
      sendResponse({
        title: document.title || "Untitled Page",
        url: window.location.href,
        html: useSelection ? selectionHtml : document.documentElement.outerHTML,
        selectionHtml,
        capturedAt: new Date().toISOString(),
      });
      return true;
    });
  }
})();
