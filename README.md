# ChatGPT Share Link → PDF

Paste a public ChatGPT shared conversation link and get a clean, printable PDF —
headings, bold/italic, lists, tables, code blocks (with language labels), links,
blockquotes, images, and KaTeX math are all preserved.

## Stack

- Next.js (App Router) + TypeScript + Tailwind + shadcn/ui
- Playwright for crawling the share page and for rendering the final PDF
- Cheerio for sanitizing/normalizing the extracted HTML
- Zod for request validation

## Getting started

```bash
npm install       # also downloads the Chromium browser via the postinstall hook
npm run dev
```

Open http://localhost:3000, paste a link like `https://chatgpt.com/share/xxxxxxxx`, and
click **Generate PDF**.

## How it works

1. `lib/validator.ts` — allowlists the URL to `chatgpt.com`/`chat.openai.com` share
   paths and resolves DNS to reject anything pointing at a private/loopback address
   (SSRF defense-in-depth).
2. `lib/crawler.ts` — launches headless Chromium, opens the share URL, polls for either
   the conversation to render or a known terminal state (deleted/private/not found),
   auto-scrolls to trigger any lazy content, then extracts each message's role and HTML.
3. `lib/parser.ts` — sanitizes the extracted HTML with Cheerio (strips scripts/buttons/
   event handlers), rebuilds code blocks with a language label, and drops images that
   resolve to a private network address.
4. `lib/pdf.ts` — assembles a self-contained HTML document (KaTeX CSS/fonts inlined as
   data URIs, no external requests needed at render time) and renders it to a PDF via
   Playwright's `page.pdf()`.
5. `app/api/generate/route.ts` — ties it together with request validation, in-memory
   rate limiting and caching, and a 55s overall timeout.

## Known limitations

- **Rate limiting and caching are in-memory**, scoped to a single warm server process.
  Fine for a single instance; back them with Redis/Upstash for a multi-instance
  deployment.
- **Vercel serverless functions don't ship a Chromium binary.** This project uses the
  full `playwright` package, which works out of the box on any regular Node.js host
  (a VM, Docker container, Railway/Render/Fly, etc.) or a Vercel deployment with a large
  enough function bundle. For Vercel's default serverless functions, swap the browser
  launch in `lib/crawler.ts`/`lib/pdf.ts` for `playwright-core` + `@sparticuz/chromium`.
- Only public ChatGPT share links are supported by design — anything else is rejected
  before any network request is made.
