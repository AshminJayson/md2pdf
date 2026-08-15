import { visit } from "unist-util-visit";
import type { Root, Code } from "mdast";
import type { Plugin } from "unified";

/**
 * Convert ```mermaid fences into <div class="mermaid"> nodes carrying the raw
 * diagram source, so mermaid.run() can render them in the browser.
 *
 * The fence must be replaced before syntax highlighting runs, otherwise shiki
 * treats the diagram as source code and emits highlighted <span> soup that
 * mermaid cannot parse.
 *
 * The source is placed in the node's children as plain text rather than an
 * attribute: mermaid reads textContent, and diagram bodies contain quotes and
 * newlines that would need escaping in an attribute. It is also stashed on
 * data-mermaid-src (base64) so a failed render can show the original.
 */
export const remarkMermaid: Plugin<[], Root> = () => {
  return (tree) => {
    visit(tree, "code", (node: Code, index, parent) => {
      if (node.lang !== "mermaid" || !parent || index === undefined) return;

      parent.children[index] = {
        type: "html",
        value:
          `<div class="mermaid" data-mermaid-src="${Buffer.from(node.value).toString("base64")}">` +
          escapeText(node.value) +
          `</div>`,
      } as never;
    });
  };
};

function escapeText(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}
