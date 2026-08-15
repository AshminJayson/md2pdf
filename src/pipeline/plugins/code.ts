import { visit } from "unist-util-visit";
import { bundledLanguages } from "shiki";
import type { Root, Code } from "mdast";
import type { Plugin } from "unified";
import type { Diagnostics } from "../../diagnostics.ts";

const KNOWN = new Set(Object.keys(bundledLanguages));

// Common fence tags that shiki does not register under that exact name.
const ALIASES: Record<string, string> = {
  sh: "bash",
  shell: "bash",
  console: "bash",
  dotenv: "ini",
  env: "ini",
  text: "txt",
  plaintext: "txt",
  hcl2: "hcl",
  jsonc: "json",
};

export interface CodeOptions {
  diagnostics: Diagnostics;
}

/**
 * Normalise fence languages before shiki runs, and report any that cannot be
 * highlighted.
 *
 * Algorithm: for each code node, skip mermaid (already converted to a div) and
 * untagged fences (file trees and box art are deliberately unhighlighted). Map
 * the tag through ALIASES, and if the result is still not a shiki bundled
 * language, clear the lang so shiki renders it as plain preformatted text
 * instead of throwing, and record a diagnostic naming the tag.
 *
 * Untagged fences are left untagged silently: they usually hold box-drawing
 * architecture diagrams or file trees, where highlighting would be wrong.
 *
 * Args:
 *   diagnostics (Diagnostics): collector for unknown fence languages.
 */
export const remarkNormaliseCode: Plugin<[CodeOptions], Root> = (options) => {
  const { diagnostics } = options;
  const reported = new Set<string>();

  return (tree) => {
    visit(tree, "code", (node: Code) => {
      if (!node.lang) return;

      const lang = node.lang.toLowerCase();
      const mapped = ALIASES[lang] ?? lang;

      if (KNOWN.has(mapped)) {
        node.lang = mapped;
        return;
      }

      if (!reported.has(lang)) {
        reported.add(lang);
        diagnostics.warn(
          "code",
          `fence language "${node.lang}" unknown - rendered unhighlighted`,
        );
      }
      node.lang = null;
    });
  };
};
