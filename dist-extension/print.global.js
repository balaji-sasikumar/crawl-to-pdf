"use strict";
(() => {
  // extension/print.ts
  function formatTimestamp(date) {
    return date.toLocaleString("en-US", {
      dateStyle: "long",
      timeStyle: "short"
    });
  }
  window.onload = () => {
    chrome.storage.local.get("printPayload", (data) => {
      if (!data.printPayload) {
        const titleEl2 = document.getElementById("doc-title");
        if (titleEl2) titleEl2.innerText = "No data found.";
        return;
      }
      const payload = data.printPayload;
      document.title = payload.title;
      const titleEl = document.getElementById("doc-title");
      if (titleEl) titleEl.innerText = payload.title;
      const metaEl = document.getElementById("doc-meta");
      if (metaEl) metaEl.innerText = `Generated: ${formatTimestamp(/* @__PURE__ */ new Date())}`;
      const container = document.getElementById("messages-container");
      if (!container) return;
      payload.messages.forEach(
        (message, index) => {
          const roleLabel = message.role === "user" ? "User" : "Assistant";
          if (index > 0) {
            const hr = document.createElement("hr");
            hr.className = "message-separator";
            container.appendChild(hr);
          }
          const section = document.createElement("section");
          section.className = "message";
          const roleSpan = document.createElement("span");
          roleSpan.className = `message-role role-${message.role}`;
          roleSpan.innerText = roleLabel;
          const contentDiv = document.createElement("div");
          contentDiv.className = "message-content";
          contentDiv.innerHTML = message.html;
          section.appendChild(roleSpan);
          section.appendChild(contentDiv);
          container.appendChild(section);
        }
      );
      chrome.storage.local.remove("printPayload");
      setTimeout(() => {
        window.print();
      }, 800);
    });
  };
})();
