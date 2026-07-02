import { chromium, type Browser } from "playwright";
import {
  ConversationNotFoundError,
  CrawlTimeoutError,
  NetworkError,
  PrivateConversationError,
  UnsupportedPageStructureError,
} from "./errors";

export interface RawMessage {
  role: "user" | "assistant";
  html: string;
}

export interface CrawlResult {
  title: string;
  sourceUrl: string;
  messages: RawMessage[];
}

const NAVIGATION_TIMEOUT_MS = 12_000;
const SELECTOR_TIMEOUT_MS = 10_000;
const SCROLL_DELAY_MS = 150;
const SCROLL_STEP_RATIO = 0.85;
const MAX_SCROLL_ITERATIONS = 400;
const MAX_SCROLL_WALL_CLOCK_MS = 28_000;
const MESSAGE_SELECTOR = "[data-message-author-role]";

const NOT_FOUND_PATTERNS = /page not found|conversation not found|doesn't exist|does not exist|no longer available|has been deleted/i;
const PRIVATE_PATTERNS = /log in to view|you need to log in|this content may be private|sign up or log in/i;
const POLL_INTERVAL_MS = 400;

type ConversationWaitResult = "ready" | "not_found" | "private" | "timeout";

/**
 * ChatGPT's "conversation has been deleted" notice is only shown for a few seconds
 * before the client-side app redirects to the default new-chat screen, so a single
 * blind wait-then-inspect (waiting the full timeout) can miss it entirely. Poll instead
 * so we catch whichever terminal state appears first.
 */
async function waitForConversationOrError(
  page: import("playwright").Page,
  timeoutMs: number,
): Promise<ConversationWaitResult> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const state = await page.evaluate((selector) => ({
        hasMessages: document.querySelectorAll(selector).length > 0,
        bodyText: document.body.innerText,
      }), MESSAGE_SELECTOR);

      if (state.hasMessages) return "ready";
      if (NOT_FOUND_PATTERNS.test(state.bodyText)) return "not_found";
      if (PRIVATE_PATTERNS.test(state.bodyText)) return "private";
    } catch {
      // page navigating between checks — retry on the next tick
    }
    await page.waitForTimeout(POLL_INTERVAL_MS);
  }
  return "timeout";
}

interface MessageSnapshotItem {
  id: string;
  role: string | null;
  html: string;
}

interface ScrollSnapshot {
  items: MessageSnapshotItem[];
  scrollTop: number;
  scrollHeight: number;
  clientHeight: number;
}

/**
 * ChatGPT renders the message list inside its own overflow-y:auto container (not the
 * window/body) and virtualizes it — messages scrolled out of view get unmounted from the
 * DOM entirely. A single "scroll to bottom, then read the DOM once" pass therefore only
 * ever captures whichever handful of messages happen to be mounted at the end. Instead we
 * find that inner scroll container, sweep it from top to bottom in overlapping steps, and
 * accumulate every distinct message (by its stable data-message-id) as it comes into view.
 */
async function collectMessagesViaVirtualScroll(page: import("playwright").Page): Promise<RawMessage[]> {
  const container = (
    await page.evaluateHandle((selector) => {
      const first = document.querySelector(selector);
      let el: HTMLElement | null = first ? (first.parentElement as HTMLElement | null) : null;
      while (el) {
        const style = window.getComputedStyle(el);
        if ((style.overflowY === "auto" || style.overflowY === "scroll") && el.scrollHeight > el.clientHeight + 50) {
          return el;
        }
        el = el.parentElement;
      }
      return (document.scrollingElement ?? document.documentElement) as HTMLElement;
    }, MESSAGE_SELECTOR)
  ).asElement();

  if (!container) return [];

  await container.evaluate((el) => {
    (el as HTMLElement).scrollTop = 0;
  });
  await page.waitForTimeout(SCROLL_DELAY_MS);

  const collected = new Map<string, { role: "user" | "assistant"; html: string; order: number }>();
  let order = 0;
  const deadline = Date.now() + MAX_SCROLL_WALL_CLOCK_MS;

  for (let i = 0; i < MAX_SCROLL_ITERATIONS && Date.now() < deadline; i++) {
    const snapshot: ScrollSnapshot = await container.evaluate((el, selector) => {
      const node = el as HTMLElement;
      const nodes = Array.from(node.querySelectorAll(selector));
      const items = nodes.map((n) => {
        const contentNode =
          n.querySelector("[data-message-content]") ?? n.querySelector(".markdown, .prose") ?? n;
        return {
          id: n.getAttribute("data-message-id") ?? "",
          role: n.getAttribute("data-message-author-role"),
          html: (contentNode as HTMLElement).innerHTML,
        };
      });
      return { items, scrollTop: node.scrollTop, scrollHeight: node.scrollHeight, clientHeight: node.clientHeight };
    }, MESSAGE_SELECTOR);

    for (const item of snapshot.items) {
      if (item.role !== "user" && item.role !== "assistant") continue;
      // data-message-id should always be present, but fall back to a content-derived key
      // rather than silently dropping the message if some message type ever lacks it.
      const key = item.id || `${item.role}:${item.html.slice(0, 200)}`;
      if (!collected.has(key)) {
        collected.set(key, { role: item.role, html: item.html, order: order++ });
      }
    }

    const reachedBottom = snapshot.scrollTop + snapshot.clientHeight >= snapshot.scrollHeight - 4;
    if (reachedBottom) break;

    const step = Math.max(snapshot.clientHeight * SCROLL_STEP_RATIO, 200);
    await container.evaluate((el, amount) => {
      (el as HTMLElement).scrollTop += amount;
    }, step);
    await page.waitForTimeout(SCROLL_DELAY_MS);
  }

  return Array.from(collected.values())
    .sort((a, b) => a.order - b.order)
    .map(({ role, html }) => ({ role, html }));
}

function cleanTitle(rawTitle: string): string {
  return rawTitle.replace(/\s*[|\-–]\s*ChatGPT\s*$/i, "").trim() || "ChatGPT Conversation";
}

export async function crawlConversation(shareUrl: string): Promise<CrawlResult> {
  let browser: Browser | undefined;
  try {
    browser = await chromium.launch({ headless: true });
    const context = await browser.newContext({
      userAgent:
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36",
      viewport: { width: 1280, height: 1800 },
    });
    context.setDefaultNavigationTimeout(NAVIGATION_TIMEOUT_MS);
    const page = await context.newPage();

    let response;
    try {
      response = await page.goto(shareUrl, { waitUntil: "domcontentloaded" });
    } catch (error) {
      const message = error instanceof Error ? error.message : "";
      if (/timeout/i.test(message)) throw new CrawlTimeoutError();
      throw new NetworkError(`Failed to reach the conversation URL: ${message}`);
    }

    if (response && response.status() === 404) {
      throw new ConversationNotFoundError();
    }
    if (response && response.status() >= 500) {
      throw new NetworkError(`ChatGPT returned a server error (status ${response.status()}).`);
    }

    const waitResult = await waitForConversationOrError(page, SELECTOR_TIMEOUT_MS);
    if (waitResult === "not_found") throw new ConversationNotFoundError();
    if (waitResult === "private") throw new PrivateConversationError();
    if (waitResult === "timeout") throw new UnsupportedPageStructureError();

    const title = cleanTitle(await page.title());
    const messages = await collectMessagesViaVirtualScroll(page);

    if (messages.length === 0) {
      throw new UnsupportedPageStructureError();
    }

    return { title, sourceUrl: shareUrl, messages };
  } finally {
    if (browser) await browser.close();
  }
}
