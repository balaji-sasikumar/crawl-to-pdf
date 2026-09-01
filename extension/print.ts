// extension/print.ts

function formatTimestamp(date: Date): string {
  return date.toLocaleString("en-US", {
    dateStyle: "long",
    timeStyle: "short",
  });
}

function extractTextPreservingLineBreaks(el: Element): string {
  const clone = el.cloneNode(true) as HTMLElement;
  const brs = Array.from(clone.querySelectorAll("br"));
  brs.forEach((br) => br.replaceWith("\n"));
  return clone.textContent || "";
}

function detectLanguage(pre: Element): string | null {
  const code = pre.querySelector("code");
  const classAttr = `${code?.getAttribute("class") ?? ""} ${pre.getAttribute("class") ?? ""}`;
  const classMatch = classAttr.match(/language-([a-zA-Z0-9+#_-]+)/);
  if (classMatch) return classMatch[1].toLowerCase();

  const copyButton = pre.querySelector('button[aria-label="Copy"]');
  if (copyButton) {
    const headerRow = copyButton.closest('div[class*="justify-between"]');
    if (headerRow) {
      const firstChild = headerRow.firstElementChild;
      const label = firstChild ? firstChild.textContent?.trim() : "";
      if (label && label.length <= 30 && !/\n/.test(label)) {
        return label.toLowerCase();
      }
    }
  }
  return null;
}

function cleanHtml(rawHtml: string): string {
  const tempDiv = document.createElement("div");
  tempDiv.innerHTML = rawHtml;

  // Rebuild code blocks
  const pres = Array.from(tempDiv.querySelectorAll("pre"));
  pres.forEach((pre) => {
    // Only process top-level pres
    if (pre.parentElement?.closest("pre")) return;

    const codeEl = pre.querySelector("code");
    const codeText = extractTextPreservingLineBreaks(codeEl || pre).replace(
      /\n+$/,
      "",
    );
    const language = detectLanguage(pre);

    const replacement = document.createElement("div");
    replacement.className = "code-block";

    if (language) {
      const langDiv = document.createElement("div");
      langDiv.className = "code-lang";
      langDiv.textContent = language;
      replacement.appendChild(langDiv);
    }

    const newPre = document.createElement("pre");
    const newCode = document.createElement("code");
    newCode.textContent = codeText;
    if (language) newCode.className = `language-${language}`;

    newPre.appendChild(newCode);
    replacement.appendChild(newPre);

    pre.replaceWith(replacement);
  });

  // Remove disallowed tags
  const DISALLOWED_TAGS = [
    "script",
    "iframe",
    "object",
    "embed",
    "form",
    "button",
    "input",
    "select",
    "textarea",
  ];
  DISALLOWED_TAGS.forEach((tag) => {
    Array.from(tempDiv.querySelectorAll(tag)).forEach((el) => el.remove());
  });

  return tempDiv.innerHTML;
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
        contentDiv.innerHTML = cleanHtml(message.html);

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
