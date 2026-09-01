// extension/print.ts

function formatTimestamp(date: Date): string {
  return date.toLocaleString("en-US", {
    dateStyle: "long",
    timeStyle: "short",
  });
}

window.onload = () => {
  chrome.storage.local.get("printPayload", (data) => {
    if (!data.printPayload) {
      const titleEl = document.getElementById("doc-title");
      if (titleEl) titleEl.innerText = "No data found.";
      return;
    }

    const payload = data.printPayload;

    document.title = payload.title;
    const titleEl = document.getElementById("doc-title");
    if (titleEl) titleEl.innerText = payload.title;

    const metaEl = document.getElementById("doc-meta");
    if (metaEl) metaEl.innerText = `Generated: ${formatTimestamp(new Date())}`;

    const container = document.getElementById("messages-container");
    if (!container) return;

    payload.messages.forEach(
      (message: { role: string; html: string }, index: number) => {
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
      },
    );

    // Clear payload to save storage
    chrome.storage.local.remove("printPayload");

    // Wait briefly for images and fonts to render before triggering print
    setTimeout(() => {
      window.print();
    }, 800);
  });
};
