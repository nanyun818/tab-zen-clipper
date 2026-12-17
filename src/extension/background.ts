/**
 * TabZen Clipper — Chrome / Edge Manifest V3 Service Worker.
 * Self-contained module (zero shared bundle chunks) so MV3 loads dist/background.js cleanly.
 */

const MENU_CLIP_PAGE = "tabzen-clip-page";
const MENU_CLIP_SELECTION = "tabzen-clip-selection";
const PENDING_CAPTURE_KEY = "tabzen_pending_capture_v1";

interface CapturePayload {
  title: string;
  url: string;
  html: string;
  selectionHtml: string;
  capturedAt: string;
}

function registerMenus(): void {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({
      id: MENU_CLIP_PAGE,
      title: "Clip Page to TabZen Markdown",
      contexts: ["page"],
    });
    chrome.contextMenus.create({
      id: MENU_CLIP_SELECTION,
      title: "Clip Selection to TabZen Markdown",
      contexts: ["selection"],
    });
  });
}

chrome.runtime.onInstalled.addListener(() => {
  registerMenus();
  if (chrome.sidePanel?.setPanelBehavior) {
    chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: false }).catch(() => {
      // Fallback to default popup on browsers without sidePanel support
    });
  }
});

async function captureAndOpenPanel(tabId: number, selectionOnly: boolean): Promise<void> {
  try {
    const response = (await chrome.tabs.sendMessage(tabId, {
      type: "TABZEN_CAPTURE_DOM",
      selectionOnly,
    })) as CapturePayload | undefined;

    if (response && response.html) {
      await chrome.storage.local.set({ [PENDING_CAPTURE_KEY]: response });
    }
  } catch {
    // Fallback: inject capture function directly via chrome.scripting
    try {
      const results = await chrome.scripting.executeScript({
        target: { tabId },
        func: (onlySel: boolean) => {
          let selectionHtml = "";
          const sel = window.getSelection();
          if (sel && sel.rangeCount > 0 && !sel.isCollapsed) {
            const frag = sel.getRangeAt(0).cloneContents();
            const wrap = document.createElement("div");
            wrap.appendChild(frag);
            selectionHtml = wrap.innerHTML;
          }
          return {
            title: document.title || "Untitled Page",
            url: window.location.href,
            html: onlySel && selectionHtml ? selectionHtml : document.documentElement.outerHTML,
            selectionHtml,
            capturedAt: new Date().toISOString(),
          };
        },
        args: [selectionOnly],
      });
      const payload = results[0]?.result as CapturePayload | undefined;
      if (payload) {
        await chrome.storage.local.set({ [PENDING_CAPTURE_KEY]: payload });
      }
    } catch {
      // Restricted chrome:// or extension pages cannot be scripted
    }
  }

  try {
    const tab = await chrome.tabs.get(tabId);
    if (chrome.sidePanel?.open && tab.windowId !== undefined) {
      await chrome.sidePanel.open({ windowId: tab.windowId });
    }
  } catch {
    // Popup can still read pending capture on next click
  }
}

chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (!tab?.id) return;
  if (info.menuItemId === MENU_CLIP_PAGE) {
    void captureAndOpenPanel(tab.id, false);
  } else if (info.menuItemId === MENU_CLIP_SELECTION) {
    void captureAndOpenPanel(tab.id, true);
  }
});

chrome.commands.onCommand.addListener(async (command) => {
  if (command !== "clip-active-page") return;
  const [activeTab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (activeTab?.id) {
    await captureAndOpenPanel(activeTab.id, false);
  }
});
