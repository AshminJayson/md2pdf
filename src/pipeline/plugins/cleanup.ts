import { visit } from "unist-util-visit";
import type { Root, Element } from "hast";
import type { Plugin } from "unified";

/**
 * Drop HTML comment nodes.
 *
 * Generated documentation often carries sentinel comments such as
 * <!-- BEGIN_GENERATED -->. rehype-raw parses these into comment nodes, which
 * would otherwise survive into the output HTML.
 */
export const rehypeStripComments: Plugin<[], Root> = () => {
  return (tree) => {
    visit(tree, "comment", (_node, index, parent) => {
      if (parent && index !== undefined) {
        parent.children.splice(index, 1);
        return index;
      }
    });
  };
};

/**
 * Tag tables whose header cells are all empty so CSS can hide the header row.
 *
 * The `| | |` two-column metadata block is a common idiom for a document-header
 * key/value panel. GitHub leaves a blank header band above it; hiding it is what
 * the author meant.
 */
export const rehypeMarkEmptyHeaders: Plugin<[], Root> = () => {
  return (tree) => {
    visit(tree, "element", (node: Element) => {
      if (node.tagName !== "table") return;

      const thead = node.children.find(
        (c): c is Element => c.type === "element" && c.tagName === "thead",
      );
      if (!thead) return;

      const cells = thead.children
        .filter((r): r is Element => r.type === "element" && r.tagName === "tr")
        .flatMap((r) =>
          r.children.filter(
            (c): c is Element => c.type === "element" && c.tagName === "th",
          ),
        );

      if (cells.length === 0) return;
      const allBlank = cells.every(
        (c) => textOf(c).trim().length === 0,
      );
      if (allBlank) {
        node.properties = { ...node.properties, "data-empty-header": "true" };
      }
    });
  };
};

function textOf(node: Element): string {
  let out = "";
  visit(node, "text", (t) => {
    out += t.value;
  });
  return out;
}
