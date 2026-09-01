// extension/background.ts

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.type === "PRINT_PDF") {
    // Store data in local storage temporarily so the print tab can retrieve it
    chrome.storage.local.set({ printPayload: request.payload }, () => {
      chrome.tabs.create({ url: chrome.runtime.getURL("print.html") });
    });
  }
});
