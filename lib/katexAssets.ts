import { readFileSync } from "node:fs";
import path from "node:path";

let cachedCss: string | null = null;

/**
 * Returns KaTeX's stylesheet with all @font-face url(fonts/...) references rewritten to
 * base64 data URIs, so the PDF-rendering page is fully self-contained and never depends
 * on a live CDN fetch at render time.
 */
export function getInlinedKatexCss(): string {
  if (cachedCss) return cachedCss;

  const katexDistDir = path.join(process.cwd(), "node_modules", "katex", "dist");
  const cssPath = path.join(katexDistDir, "katex.min.css");
  const fontsDir = path.join(katexDistDir, "fonts");

  let css = readFileSync(cssPath, "utf-8");
  const fontExtensionToMime: Record<string, string> = {
    woff2: "font/woff2",
    woff: "font/woff",
    ttf: "font/ttf",
  };

  css = css.replace(/url\(fonts\/([^)]+)\)/g, (match, fileName: string) => {
    const extension = fileName.split(".").pop() ?? "";
    const mime = fontExtensionToMime[extension];
    if (!mime) return match;
    try {
      const fontData = readFileSync(path.join(fontsDir, fileName));
      return `url(data:${mime};base64,${fontData.toString("base64")})`;
    } catch {
      return match;
    }
  });

  cachedCss = css;
  return cachedCss;
}
