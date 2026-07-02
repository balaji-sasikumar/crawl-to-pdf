import * as cheerio from "cheerio";
import type { AnyNode } from "domhandler";
import { promises as dns } from "node:dns";
import type { RawMessage } from "./crawler";

export interface CodeBlock {
  language: string | null;
  code: string;
}

export interface ParsedMessage {
  role: "user" | "assistant";
  html: string;
  text: string;
  codeBlocks: CodeBlock[];
}

const DISALLOWED_TAGS = [
  "script",
  "style",
  "iframe",
  "object",
  "embed",
  "form",
  "button",
  "input",
  "select",
  "textarea",
  "link",
  "meta",
];

/**
 * ChatGPT's current UI doesn't tag code with a `language-xxx` class — it renders the
 * language name as plain header text next to the copy button (e.g. an icon + "JavaScript").
 * Fall back to reading that header when the legacy class-based signal isn't present.
 */
function detectLanguage($: cheerio.CheerioAPI, pre: cheerio.Cheerio<AnyNode>): string | null {
  const code = pre.find("code").first();
  const classAttr = `${code.attr("class") ?? ""} ${pre.attr("class") ?? ""}`;
  const classMatch = classAttr.match(/language-([a-zA-Z0-9+#_-]+)/);
  if (classMatch) return classMatch[1].toLowerCase();

  const copyButton = pre.find('button[aria-label="Copy"]').first();
  if (copyButton.length > 0) {
    const headerRow = copyButton.closest('div[class*="justify-between"]');
    const label = headerRow.length > 0 ? headerRow.children().first().text().trim() : "";
    if (label && label.length <= 30 && !/\n/.test(label)) {
      return label.toLowerCase();
    }
  }

  return null;
}

/**
 * CodeMirror (ChatGPT's code block renderer) separates lines with <br> instead of
 * newline characters, which cheerio's .text() silently drops — collapsing multi-line
 * snippets into one run-on line. Convert breaks to real newlines before extracting text.
 */
function extractTextPreservingLineBreaks($: cheerio.CheerioAPI, el: cheerio.Cheerio<AnyNode>): string {
  const clone = el.clone();
  clone.find("br").each((_, br) => {
    $(br).replaceWith("\n");
  });
  return clone.text();
}

function rebuildCodeBlocks($: cheerio.CheerioAPI): CodeBlock[] {
  const collected: CodeBlock[] = [];

  const topLevelPres = $("pre").filter((_, el) => $(el).parents("pre").length === 0);

  topLevelPres.each((_, el) => {
    const pre = $(el);
    const codeEl = pre.find("code").first();
    const code = extractTextPreservingLineBreaks($, codeEl.length > 0 ? codeEl : pre).replace(/\n+$/, "");
    const language = detectLanguage($, pre);
    collected.push({ language, code });

    const replacement = $("<div>").addClass("code-block");
    if (language) {
      replacement.append($("<div>").addClass("code-lang").text(language));
    }
    const newPre = $("<pre>");
    const newCode = $("<code>").text(code);
    if (language) newCode.addClass(`language-${language}`);
    newPre.append(newCode);
    replacement.append(newPre);

    pre.replaceWith(replacement);
  });

  return collected;
}

function stripDangerousAttributes($: cheerio.CheerioAPI): void {
  $("*").each((_, el) => {
    const attribs = (el as unknown as { attribs?: Record<string, string> }).attribs ?? {};
    for (const name of Object.keys(attribs)) {
      if (/^on/i.test(name)) $(el).removeAttr(name);
    }
  });

  $("a[href]").each((_, el) => {
    const href = $(el).attr("href") ?? "";
    if (/^\s*javascript:/i.test(href)) {
      $(el).removeAttr("href");
    } else {
      $(el).attr("target", "_blank").attr("rel", "noopener noreferrer");
    }
  });
}

const PRIVATE_HOSTNAME_PATTERNS = /^(localhost|127\.|10\.|192\.168\.|169\.254\.|0\.0\.0\.0|::1)/i;

function isObviouslyPrivateHost(hostname: string): boolean {
  if (PRIVATE_HOSTNAME_PATTERNS.test(hostname)) return true;
  const octets = hostname.match(/^172\.(\d+)\./);
  if (octets) {
    const second = Number(octets[1]);
    if (second >= 16 && second <= 31) return true;
  }
  return false;
}

async function isPublicHostname(hostname: string): Promise<boolean> {
  if (isObviouslyPrivateHost(hostname)) return false;
  try {
    const results = await dns.lookup(hostname, { all: true });
    return results.every((r) => {
      if (r.address.includes(":")) {
        const a = r.address.toLowerCase();
        return a !== "::1" && !a.startsWith("fe80:") && !a.startsWith("fc") && !a.startsWith("fd");
      }
      return !isObviouslyPrivateHost(r.address);
    });
  } catch {
    return false;
  }
}

async function sanitizeImages($: cheerio.CheerioAPI): Promise<void> {
  const images = $("img[src]").toArray();
  const hostnames = new Set<string>();

  for (const img of images) {
    const src = $(img).attr("src") ?? "";
    if (src.startsWith("data:")) continue;
    try {
      const parsed = new URL(src);
      if (parsed.protocol === "https:" || parsed.protocol === "http:") {
        hostnames.add(parsed.hostname);
      }
    } catch {
      // not an absolute URL — drop below
    }
  }

  const safety = new Map<string, boolean>();
  await Promise.all(
    Array.from(hostnames).map(async (hostname) => {
      safety.set(hostname, await isPublicHostname(hostname));
    }),
  );

  for (const img of images) {
    const el = $(img);
    const src = el.attr("src") ?? "";
    if (src.startsWith("data:")) continue;
    let hostname: string | null = null;
    try {
      hostname = new URL(src).hostname;
    } catch {
      hostname = null;
    }
    if (!hostname || !safety.get(hostname)) {
      el.replaceWith($("<span>").addClass("blocked-image").text("[image unavailable]"));
    }
  }
}

export async function parseMessage(raw: RawMessage): Promise<ParsedMessage> {
  const $ = cheerio.load(raw.html, null, false);

  $("*")
    .contents()
    .each((_, node) => {
      if (node.type === "comment") $(node).remove();
    });

  // Run before stripping <button> — code blocks embed their copy button next to a plain-text
  // language label, which we read as a language signal before the whole <pre> is rebuilt.
  const codeBlocks = rebuildCodeBlocks($);

  $(DISALLOWED_TAGS.join(",")).remove();
  stripDangerousAttributes($);
  await sanitizeImages($);

  return {
    role: raw.role,
    html: $.html(),
    text: $.text().trim(),
    codeBlocks,
  };
}

export async function parseMessages(rawMessages: RawMessage[]): Promise<ParsedMessage[]> {
  return Promise.all(rawMessages.map(parseMessage));
}
