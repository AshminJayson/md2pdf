import { visit } from "unist-util-visit";
import { readFileSync, existsSync } from "node:fs";
import { resolve, dirname, extname } from "node:path";
import type { Root } from "hast";
import type { Plugin } from "unified";
import type { Diagnostics } from "../../diagnostics.ts";

const MIME: Record<string, string> = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".svg": "image/svg+xml",
  ".webp": "image/webp",
  ".avif": "image/avif",
  ".bmp": "image/bmp",
  ".ico": "image/x-icon",
};

export interface ImageOptions {
  sourcePath: string;
  diagnostics: Diagnostics;
}

/**
 * Inline every local <img src> as a data: URI, resolved relative to the markdown
 * file rather than the process CWD.
 *
 * Relative resolution matters concretely: the consolidated security report
 * references screenshots in sibling project directories, so a CWD-relative
 * lookup silently produces a document full of broken images.
 *
 * Inlining (rather than rewriting to an absolute file:// path) keeps the
 * intermediate HTML a single portable artifact and removes any chance of Chrome
 * racing the PDF print against unfinished disk loads.
 *
 * Remote http(s) sources are left untouched and reported, since the render runs
 * offline from a file:// page and they will not load.
 *
 * Args:
 *   sourcePath (string): absolute path of the markdown file being converted.
 *   diagnostics (Diagnostics): collector for missing/skipped images.
 */
export const rehypeInlineImages: Plugin<[ImageOptions], Root> = (options) => {
  const { sourcePath, diagnostics } = options;
  const baseDir = dirname(resolve(sourcePath));

  return (tree) => {
    visit(tree, "element", (node) => {
      if (node.tagName !== "img") return;
      const src = node.properties?.src;
      if (typeof src !== "string" || src.startsWith("data:")) return;

      if (/^https?:\/\//i.test(src)) {
        diagnostics.warn(
          "image",
          `remote image not fetched (offline render): ${src}`,
        );
        return;
      }

      const abs = resolve(baseDir, decodeURIComponent(src));
      if (!existsSync(abs)) {
        diagnostics.warn("image", `not found: ${src} (resolved to ${abs})`);
        node.properties.src = "";
        node.properties["data-md2pdf-missing"] = src;
        return;
      }

      const mime = MIME[extname(abs).toLowerCase()];
      if (!mime) {
        diagnostics.warn("image", `unsupported image type: ${src}`);
        return;
      }

      node.properties.src = `data:${mime};base64,${readFileSync(abs).toString("base64")}`;
    });
  };
};
