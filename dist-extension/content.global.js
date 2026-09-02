"use strict";
(() => {
  // extension/content.ts
  var MESSAGE_SELECTOR = "[data-message-author-role]";
  var SCROLL_DELAY_MS = 150;
  var SCROLL_STEP_RATIO = 0.85;
  var MAX_SCROLL_ITERATIONS = 600;
  var MAX_SCROLL_WALL_CLOCK_MS = 9e4;
  var delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  async function readSnapshot(container, selector) {
    const isDoc = container === document.documentElement || container === document.body;
    const containerTop = isDoc ? 0 : container.getBoundingClientRect().top;
    const scrollTop = isDoc ? window.pageYOffset || document.documentElement.scrollTop : container.scrollTop;
    const nodes = Array.from(container.querySelectorAll(selector));
    const items = nodes.map((n) => {
      var _a, _b, _c;
      const node = n;
      const contentNode = (_b = (_a = node.querySelector("[data-message-content]")) != null ? _a : node.querySelector(".markdown, .prose")) != null ? _b : node;
      return {
        id: (_c = node.getAttribute("data-message-id")) != null ? _c : "",
        role: node.getAttribute("data-message-author-role"),
        html: contentNode.innerHTML,
        docTop: node.getBoundingClientRect().top - containerTop + scrollTop
      };
    });
    return {
      items,
      scrollTop,
      scrollHeight: isDoc ? document.documentElement.scrollHeight : container.scrollHeight,
      clientHeight: isDoc ? window.innerHeight : container.clientHeight
    };
  }
  async function sweepMessages() {
    const first = document.querySelector(MESSAGE_SELECTOR);
    let container = first ? first.parentElement : null;
    while (container) {
      const style = window.getComputedStyle(container);
      if ((style.overflowY === "auto" || style.overflowY === "scroll") && container.scrollHeight > container.clientHeight + 50) {
        break;
      }
      container = container.parentElement;
    }
    if (!container)
      container = document.scrollingElement || document.documentElement;
    const originalScroll = container.scrollTop;
    let previousFirstId = null;
    let unchangedCount = 0;
    let pagesLoaded = 1;
    for (let p = 0; p < 1e3; p++) {
      const isDoc = container === document.documentElement || container === document.body;
      if (isDoc) {
        if (window.scrollY <= 0) {
          window.scrollTo(0, 500);
          await delay(50);
        }
        window.scrollTo(0, 0);
      } else {
        if (container.scrollTop <= 0) {
          container.scrollTop = 500;
          await delay(50);
        }
        container.scrollTop = 0;
      }
      container.dispatchEvent(new Event("scroll", { bubbles: true }));
      window.dispatchEvent(new Event("scroll", { bubbles: true }));
      await delay(150);
      const firstMessage = document.querySelector(MESSAGE_SELECTOR);
      const currentFirstId = firstMessage ? firstMessage.getAttribute("data-message-id") : null;
      if (currentFirstId === previousFirstId) {
        unchangedCount++;
        if (unchangedCount >= 40) {
          break;
        }
        const btn2 = document.getElementById("export-pdf-btn");
        if (btn2) {
          const span = btn2.querySelector("span");
          if (span)
            span.innerText = `Waiting for API (${Math.floor(unchangedCount / 6)}s)...`;
        }
      } else {
        previousFirstId = currentFirstId;
        unchangedCount = 0;
        pagesLoaded++;
        const btn2 = document.getElementById("export-pdf-btn");
        if (btn2) {
          const span = btn2.querySelector("span");
          if (span) span.innerText = `Loaded ${pagesLoaded} pages...`;
        }
      }
    }
    const btn = document.getElementById("export-pdf-btn");
    if (btn) {
      const span = btn.querySelector("span");
      if (span) span.innerText = `Sweeping down...`;
    }
    await delay(SCROLL_DELAY_MS * 3);
    const collected = /* @__PURE__ */ new Map();
    const mergeItems = (items) => {
      for (const item of items) {
        if (item.role !== "user" && item.role !== "assistant") continue;
        const key = item.id || `${item.role}:${item.html.slice(0, 200)}`;
        const existing = collected.get(key);
        if (existing) {
          if (item.html.length > existing.html.length) existing.html = item.html;
          existing.docTop = item.docTop;
        } else {
          collected.set(key, {
            role: item.role,
            html: item.html,
            docTop: item.docTop
          });
        }
      }
    };
    const deadline = Date.now() + MAX_SCROLL_WALL_CLOCK_MS;
    for (let i = 0; i < MAX_SCROLL_ITERATIONS && Date.now() < deadline; i++) {
      const snapshot = await readSnapshot(container, MESSAGE_SELECTOR);
      mergeItems(snapshot.items);
      if (snapshot.scrollTop + snapshot.clientHeight >= snapshot.scrollHeight - 4) {
        break;
      }
      const step = Math.max(snapshot.clientHeight * SCROLL_STEP_RATIO, 200);
      container.scrollTop += step;
      await delay(SCROLL_DELAY_MS);
    }
    container.scrollTop = 0;
    await delay(SCROLL_DELAY_MS * 2);
    const finalSnapshot = await readSnapshot(container, MESSAGE_SELECTOR);
    mergeItems(finalSnapshot.items);
    container.scrollTop = originalScroll;
    return Array.from(collected.values()).sort((a, b) => a.docTop - b.docTop).map((m) => ({ role: m.role, html: m.html }));
  }
  function injectButton() {
    if (document.getElementById("export-pdf-btn")) return;
    const header = document.querySelector("header") || document.querySelector(".sticky.top-0") || document.body;
    const shareBtn = header.querySelector(
      'button[aria-label="Share"], button[title="Share chat"], [data-testid="share-button"], button[title="Share"]'
    );
    let flexContainer = null;
    let insertBeforeNode = null;
    if (shareBtn) {
      let current = shareBtn.parentElement;
      let childOfFlex = shareBtn;
      for (let i = 0; i < 4; i++) {
        if (!current) break;
        if (current.className.includes("gap-") && current.className.includes("flex")) {
          flexContainer = current;
          insertBeforeNode = childOfFlex;
          break;
        }
        childOfFlex = current;
        current = current.parentElement;
      }
    }
    if (!flexContainer) {
      flexContainer = header.querySelector(
        '.flex.items-center.gap-2, [data-testid="header-actions"], .flex.items-center.justify-end'
      );
      insertBeforeNode = flexContainer ? flexContainer.firstElementChild : null;
    }
    if (!flexContainer) return;
    const btn = document.createElement("button");
    btn.id = "export-pdf-btn";
    if (shareBtn) {
      btn.className = shareBtn.className;
    } else {
      btn.className = "flex items-center gap-1.5 rounded-lg border border-token-border-light bg-token-main-surface-primary px-3 py-1.5 text-xs text-token-text-secondary hover:bg-token-main-surface-secondary";
    }
    btn.style.marginLeft = "8px";
    btn.style.marginRight = "8px";
    btn.style.display = "flex";
    btn.style.alignItems = "center";
    btn.style.gap = "6px";
    btn.style.cursor = "pointer";
    btn.style.pointerEvents = "auto";
    btn.innerHTML = `
    <svg stroke="currentColor" fill="none" stroke-width="2" viewBox="0 0 24 24" stroke-linecap="round" stroke-linejoin="round" height="1em" width="1em" xmlns="http://www.w3.org/2000/svg"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="16" y1="13" x2="8" y2="13"></line><line x1="16" y1="17" x2="8" y2="17"></line><polyline points="10 9 9 9 8 9"></polyline></svg>
    <span>Export PDF</span>
  `;
    btn.onclick = async () => {
      const textSpan = btn.querySelector("span");
      if (textSpan) textSpan.innerText = "Extracting...";
      btn.style.opacity = "0.7";
      btn.disabled = true;
      try {
        const messages = await sweepMessages();
        const titleNode = document.title || "ChatGPT Conversation";
        const title = titleNode.replace(/\s*[|\-–]\s*ChatGPT\s*$/i, "").trim() || "ChatGPT Conversation";
        chrome.runtime.sendMessage({
          type: "PRINT_PDF",
          payload: { title, messages }
        });
      } catch (e) {
        console.error(e);
        alert("Failed to extract messages.");
      } finally {
        if (textSpan) textSpan.innerText = "Export PDF";
        btn.style.opacity = "1";
        btn.disabled = false;
      }
    };
    if (insertBeforeNode && insertBeforeNode.parentNode === flexContainer) {
      flexContainer.insertBefore(btn, insertBeforeNode);
    } else {
      flexContainer.prepend(btn);
    }
  }
  var observer = new MutationObserver(() => {
    injectButton();
  });
  observer.observe(document.body, { childList: true, subtree: true });
  injectButton();
})();
