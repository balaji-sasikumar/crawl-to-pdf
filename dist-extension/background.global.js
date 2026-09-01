"use strict";
(() => {
  // extension/background.ts
  chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.type === "PRINT_PDF") {
      chrome.storage.local.set({ printPayload: request.payload }, () => {
        chrome.tabs.create({ url: chrome.runtime.getURL("print.html") });
      });
    }
  });
})();
