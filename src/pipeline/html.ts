import { readFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join, resolve } from "node:path";
import type { Config } from "../config.ts";
import type { Heading, RenderedMarkdown } from "./markdown.ts";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, "..", "..");
const NM = join(ROOT, "node_modules");

const VENDOR_THEME: Record<string, string> = {
  "github-light": join(NM, "github-markdown-css", "github-markdown-light.css"),
  "github-dark": join(NM, "github-markdown-css", "github-markdown-dark.css"),
};

/**
 * Locate a theme's CSS. Accepts a built-in name, a name under src/themes, or a
 * path to a user stylesheet.
 */
function themeCss(theme: string): string {
  const builtin = join(ROOT, "src", "themes", `${theme}.css`);
  const parts: string[] = [];

  const vendor = VENDOR_THEME[theme] ?? VENDOR_THEME["github-light"];
  parts.push(readFileSync(vendor, "utf8"));
  parts.push(readFileSync(join(NM, "remark-github-blockquote-alert", "alert.css"), "utf8"));
  parts.push(readFileSync(join(ROOT, "src", "themes", "_base-print.css"), "utf8"));

  if (existsSync(builtin)) {
    parts.push(readFileSync(builtin, "utf8"));
  } else if (!VENDOR_THEME[theme]) {
    const custom = resolve(theme);
    if (!existsSync(custom)) {
      throw new Error(`theme not found: ${theme}`);
    }
    parts.push(readFileSync(custom, "utf8"));
  }

  return parts.join("\n\n");
}

function tocHtml(headings: Heading[]): string {
  const items = headings
    .filter((h) => h.depth >= 2 && h.depth <= 4 && h.id)
    .map(
      (h) =>
        `<li class="toc-d${h.depth}"><a href="#${h.id}">${escapeHtml(h.text)}</a></li>`,
    )
    .join("\n");
  if (!items) return "";
  return `<nav class="md2pdf-toc"><h1>Contents</h1><ul>\n${items}\n</ul></nav>`;
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/**
 * Assemble a single self-contained HTML document.
 *
 * Everything is inlined - theme CSS, the mermaid bundle, and every image as a
 * data URI - so the page has zero subresource loads. That removes any race
 * between Chrome finishing the network and the PDF being printed, and makes the
 * --html artifact portable.
 *
 * mermaid.min.js is the IIFE build rather than the published ESM entry, because
 * mermaid v11's mermaid.core.mjs is code-split and its lazy per-diagram imports
 * fail under file://.
 *
 * Args:
 *   doc (RenderedMarkdown): body HTML plus extracted title/headings.
 *   config (Config): reads theme, toc, title, h1PageBreak.
 *
 * Returns:
 *   string: complete HTML document text.
 */
export function buildHtml(doc: RenderedMarkdown, config: Config): string {
  const mermaidJs = readFileSync(join(NM, "mermaid", "dist", "mermaid.min.js"), "utf8");
  const title = config.title ?? doc.title ?? "Document";
  const bodyClass = ["markdown-body", config.h1PageBreak ? "md2pdf-h1-break" : ""]
    .filter(Boolean)
    .join(" ");

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>${escapeHtml(title)}</title>
<style>
${themeCss(config.theme)}
</style>
</head>
<body>
<article class="${bodyClass}">
${config.toc ? tocHtml(doc.headings) : ""}
${doc.html}
</article>
<script>
${mermaidJs}
</script>
</body>
</html>
`;
}
