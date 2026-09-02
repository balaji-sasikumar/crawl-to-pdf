# Crawl-to-PDF: ChatGPT Exporter

A tool to export ChatGPT conversations into clean, beautifully formatted PDFs. Headings, bold/italic, lists, tables, code blocks (with language labels), links, blockquotes, images, and KaTeX math are all perfectly preserved.

This repository contains **two distinct tools** depending on your needs:

1. **The Chrome Extension**: For exporting your active, private ChatGPT conversations directly from your browser.
2. **The Server-Side Web App**: A Next.js application for generating PDFs from public ChatGPT Shared Links.

---

## 1. The Chrome Extension (For Active/Private Chats)

The Chrome Extension runs entirely locally in your browser. It injects a native "Export PDF" button directly into the ChatGPT UI, paginates through your entire conversation history automatically, and generates a printable PDF without ever sending your private data to an external server.

### Installation (Unpacked Extension)

1. Clone this repository and install dependencies:
   ```bash
   npm install
   ```
2. Build the extension:
   ```bash
   npm run build:ext
   ```
   *This bundles the TypeScript files and generates the final extension in the `dist-extension/` directory.*
3. Open Google Chrome and navigate to `chrome://extensions/`.
4. Enable **Developer mode** in the top right corner.
5. Click **Load unpacked** and select the `dist-extension/` directory from this repository.

### How to Use

1. Open any active chat on [ChatGPT](https://chatgpt.com/).
2. Look for the **Export PDF** button in the top right corner, right next to the native "Share" button.
3. Click it! The extension will automatically scroll to the top of the chat to load all historical messages.
4. Once the chat is fully loaded, it will extract the content, sanitize it, and open a new print-ready tab.
5. Save as PDF using your browser's native print dialog!

### How it works internally
- `extension/content.ts` — Injects the UI button, handles the "scroll jostling" to force ChatGPT's API to paginate, sweeps the DOM to collect messages, and sends them to the background worker.
- `extension/background.ts` — Receives the swept messages and stores them in `chrome.storage.local`, then opens a new tab to `print.html`.
- `extension/print.ts` — Retrieves the payload, sanitizes the HTML, rebuilds `CodeMirror` DOM blocks into clean `<pre><code>` structures, and triggers `window.print()`.

---

## 2. The Server-Side Web App (For Shared Links)

The server-side web app is built with Next.js and Playwright. It is designed to take a public ChatGPT shared link (`https://chatgpt.com/share/...`) and generate a PDF completely server-side.

### Stack

- Next.js (App Router) + TypeScript + Tailwind + shadcn/ui
- Playwright for crawling the share page and rendering the final PDF
- Cheerio for sanitizing/normalizing the extracted HTML
- Zod for request validation

### Getting started

```bash
npm install       # also downloads the Chromium browser via the postinstall hook
npm run dev
```

Open http://localhost:3000, paste a link like `https://chatgpt.com/share/xxxxxxxx`, and click **Generate PDF**.

### How it works internally

1. `lib/validator.ts` — Allowlists the URL to ChatGPT share paths and resolves DNS to reject private addresses (SSRF defense).
2. `lib/crawler.ts` — Launches headless Chromium, opens the share URL, auto-scrolls to trigger lazy content, and extracts the raw HTML.
3. `lib/parser.ts` — Sanitizes the extracted HTML with Cheerio, rebuilds code blocks, and drops dangerous/private images.
4. `lib/pdf.ts` — Assembles a self-contained HTML document (inlining fonts/CSS) and renders it to a PDF via Playwright's `page.pdf()`.
5. `app/api/generate/route.ts` — API endpoint with rate-limiting, caching, and timeouts.

## Known limitations (Server-Side App)

- **Rate limiting and caching are in-memory**, scoped to a single warm server process.
- **Vercel serverless functions don't ship a Chromium binary.** For Vercel's default serverless functions, swap the browser launch in `lib/crawler.ts`/`lib/pdf.ts` for `playwright-core` + `@sparticuz/chromium`. (Or deploy to Google Cloud Run / Docker using the provided `Dockerfile`).
- Only public ChatGPT share links are supported by the server-side app. For active/private chats, use the Chrome Extension.
