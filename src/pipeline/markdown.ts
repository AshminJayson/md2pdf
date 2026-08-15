import { unified } from "unified";
import remarkParse from "remark-parse";
import remarkGfm from "remark-gfm";
import remarkFrontmatter from "remark-frontmatter";
import remarkMath from "remark-math";
import remarkEmoji from "remark-emoji";
import remarkRehype from "remark-rehype";
import rehypeRaw from "rehype-raw";
import rehypeSlug from "rehype-slug";
import rehypeMathjax from "rehype-mathjax";
import rehypeStringify from "rehype-stringify";
import rehypeShiki from "@shikijs/rehype";
import { remarkAlert } from "remark-github-blockquote-alert";
import { parse as parseYaml } from "yaml";
import { visit } from "unist-util-visit";
import { toString as hastToString } from "hast-util-to-string";

import { remarkMermaid } from "./plugins/mermaid.ts";
import { remarkNormaliseCode } from "./plugins/code.ts";
import { rehypeInlineImages } from "./plugins/images.ts";
import { rehypeStripComments, rehypeMarkEmptyHeaders } from "./plugins/cleanup.ts";
import type { Diagnostics } from "../diagnostics.ts";
import type { Config } from "../config.ts";

export interface Heading {
  depth: number;
  text: string;
  id: string;
}

export interface RenderedMarkdown {
  html: string;
  frontmatter: Record<string, unknown> | undefined;
  title: string | undefined;
  headings: Heading[];
}

/**
 * Convert markdown source to a GitHub-equivalent HTML fragment.
 *
 * Pipeline order is load-bearing:
 *   1. remark-parse + remark-gfm  - CommonMark/GFM, matching github.com exactly
 *   2. remark-frontmatter         - recognise YAML so it is stripped, not rendered
 *   3. remark-mermaid             - claim ```mermaid fences BEFORE shiki sees them
 *   4. remark-normalise-code      - alias/validate remaining fence languages
 *   5. remark-alert               - > [!NOTE] into GitHub's markdown-alert markup
 *   6. remark-emoji               - :shortcode: to unicode
 *   7. remark-math                - only when enabled; see config.math
 *   8. remark-rehype (raw pass)   - carry raw HTML through as raw nodes
 *   9. rehype-raw                 - parse that raw HTML into real elements
 *  10. cleanup / slug / shiki / images / mathjax
 *
 * Raw HTML is only reachable through step 8's allowDangerousHtml plus step 9.
 * Inline code spans are `inlineCode` nodes and never become raw nodes, so text
 * like `('<table>', 'is_active')` inside backticks cannot open a real element.
 *
 * Args:
 *   source (string): markdown text.
 *   sourcePath (string): absolute path, used to resolve relative image links.
 *   config (Config): resolved settings; reads `math` and `safe`.
 *   diagnostics (Diagnostics): collector passed to sub-plugins.
 *
 * Returns:
 *   RenderedMarkdown with keys:
 *     html (string)        - body fragment, no <html>/<head> wrapper
 *     frontmatter (object) - parsed YAML, or undefined when absent
 *     title (string)       - text of the first h1, or undefined
 *     headings (Heading[]) - {depth, text, id} in document order, for the TOC
 */
export async function renderMarkdown(
  source: string,
  sourcePath: string,
  config: Config,
  diagnostics: Diagnostics,
): Promise<RenderedMarkdown> {
  let frontmatter: Record<string, unknown> | undefined;
  const headings: Heading[] = [];
  let title: string | undefined;

  const processor = unified()
    .use(remarkParse)
    .use(remarkGfm)
    .use(remarkFrontmatter, ["yaml"])
    .use(() => (tree) => {
      visit(tree, "yaml", (node: { value: string }) => {
        try {
          frontmatter = parseYaml(node.value) ?? undefined;
        } catch (err) {
          diagnostics.warn(
            "markdown",
            `frontmatter is not valid YAML - ignored (${(err as Error).message})`,
          );
        }
      });
    })
    .use(remarkMermaid)
    .use(remarkNormaliseCode, { diagnostics })
    .use(remarkAlert)
    .use(remarkEmoji, { accessible: false });

  if (config.math) processor.use(remarkMath);

  processor
    .use(remarkRehype, { allowDangerousHtml: !config.safe })
    .use(rehypeRaw)
    .use(rehypeStripComments)
    .use(rehypeMarkEmptyHeaders)
    .use(rehypeSlug)
    .use(() => (tree) => {
      visit(tree, "element", (node) => {
        const m = /^h([1-6])$/.exec(node.tagName);
        if (!m) return;
        const text = hastToString(node).trim();
        const id = typeof node.properties?.id === "string" ? node.properties.id : "";
        headings.push({ depth: Number(m[1]), text, id });
        if (m[1] === "1" && title === undefined) title = text;
      });
    })
    .use(rehypeShiki, {
      theme: "github-light-default",
      // Diagram divs and untagged fences must not be touched.
      transformers: [],
    })
    .use(rehypeInlineImages, { sourcePath, diagnostics });

  if (config.math) processor.use(rehypeMathjax);

  processor.use(rehypeStringify, { allowDangerousHtml: true });

  const file = await processor.process(source);

  return { html: String(file), frontmatter, title, headings };
}
