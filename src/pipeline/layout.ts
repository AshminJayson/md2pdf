// Runs inside the page, after emulateMediaType('print'). Returns diagnostics to
// the Node side. Everything here needs real measured geometry, which is why it
// cannot be expressed as static CSS.

export interface LayoutReport {
  scaled: { kind: string; label: string; percent: number }[];
  wrapped: string[];
  breakable: number;
}

export interface LayoutParams {
  pageWidthPx: number;
  pageHeightPx: number;
  codeWrap: "scale" | "wrap" | "none";
  minFontPx: number;
  scaleWarnPercent: number;
}

/**
 * Body of the browser-side layout pass, serialised into the page by render.ts.
 *
 * Three jobs, in order:
 *
 *  1. Fit-to-width. For every <pre> and <table>, compare scrollWidth against the
 *     printable width. Shrink font-size in 0.5px steps down to minFontPx. Only if
 *     that still does not fit does a <pre> switch to pre-wrap. Shrinking is tried
 *     first because architecture diagrams drawn in box-drawing characters can run
 *     to 180+ columns: reflowing those destroys the diagram, whereas a smaller
 *     font merely makes it denser.
 *
 *  2. Smart break-inside. An element taller than the page can never satisfy
 *     break-inside:avoid, so Chrome pushes it to a fresh page and splits it
 *     anyway, wasting most of the preceding page. Only elements shorter than 85%
 *     of the printable height get the rule.
 *
 *  3. Force <details> open, so collapsed content is not silently absent.
 *
 * Returns a LayoutReport:
 *   scaled    - {kind, label, percent} per element whose font was reduced
 *   wrapped   - labels of <pre> blocks that had to reflow
 *   breakable - count of elements left splittable because they exceed a page
 */
export function layoutPass(params: LayoutParams): LayoutReport {
  const { pageWidthPx, pageHeightPx, codeWrap, minFontPx, scaleWarnPercent } =
    params;
  const report: LayoutReport = { scaled: [], wrapped: [], breakable: 0 };

  const label = (el: Element): string => {
    const text = (el.textContent ?? "").trim().replace(/\s+/g, " ");
    return text.length > 48 ? text.slice(0, 48) + "..." : text || "(empty)";
  };

  document.querySelectorAll("details").forEach((d) => d.setAttribute("open", ""));

  /**
   * Width the element needs, measured by temporarily forcing an intrinsic sizing
   * keyword. scrollWidth is unreliable here: with overflow:visible (required so
   * print does not clip) a block reports no overflow at all.
   *
   * `max-content` for code - the unwrapped width, since reflowing is a failure.
   * `min-content` for tables - the narrowest they can wrap to, since a table
   * that fits after wrapping needs no intervention at all.
   */
  const needs = (el: HTMLElement, keyword: "max-content" | "min-content"): number => {
    const target =
      keyword === "max-content"
        ? ((el.querySelector("code") as HTMLElement | null) ?? el)
        : el;
    const prevWidth = target.style.width;
    const prevDisplay = target.style.display;
    target.style.width = keyword;
    if (keyword === "max-content" && target.tagName === "CODE") {
      target.style.display = "inline-block";
    }
    const width = target.getBoundingClientRect().width;
    target.style.width = prevWidth;
    target.style.display = prevDisplay;
    return width;
  };

  // Box-drawing glyphs mean the block's meaning lives in column alignment, so
  // reflowing it is destruction, not degradation. Such blocks fall back to a
  // geometric scale instead of ever wrapping.
  const BOX_ART = /[─-╿▀-▟]/;

  const fit = (el: HTMLElement, kind: string, fallback: "wrap" | "scale"): void => {
    const keyword = fallback === "wrap" ? "max-content" : "min-content";
    if (needs(el, keyword) <= pageWidthPx + 1) return;

    const start = parseFloat(getComputedStyle(el).fontSize) || 12;
    let size = start;

    while (size > minFontPx && needs(el, keyword) > pageWidthPx + 1) {
      size -= 0.5;
      el.style.fontSize = `${size}px`;
    }

    if (needs(el, keyword) <= pageWidthPx + 1) {
      const percent = Math.round((size / start) * 100);
      if (percent < scaleWarnPercent) {
        report.scaled.push({ kind, label: label(el), percent });
      }
      return;
    }

    if (fallback === "wrap") {
      // Wrapping already solves the width problem, so keep the original size -
      // a block that is both shrunken and reflowed is needlessly unreadable.
      el.style.fontSize = "";
      el.style.whiteSpace = "pre-wrap";
      el.style.overflowWrap = "anywhere";
      report.wrapped.push(label(el));
      return;
    }

    const ratio = pageWidthPx / needs(el, keyword);
    const height = el.offsetHeight;
    el.style.transformOrigin = "left top";
    el.style.transform = `scale(${ratio})`;
    // A transform does not affect layout, so the element still reserves its
    // untransformed height and would leave a gap the size of what it shed.
    el.style.marginBottom = `${height * (ratio - 1)}px`;
    report.scaled.push({
      kind,
      label: label(el),
      percent: Math.round((size / start) * ratio * 100),
    });
  };

  if (codeWrap !== "none") {
    document.querySelectorAll<HTMLElement>(".markdown-body pre").forEach((pre) => {
      if (codeWrap === "wrap") {
        pre.style.whiteSpace = "pre-wrap";
        pre.style.overflowWrap = "anywhere";
        return;
      }
      const isBoxArt = BOX_ART.test(pre.textContent ?? "");
      fit(pre, isBoxArt ? "box-art" : "code", isBoxArt ? "scale" : "wrap");
    });
  }

  document.querySelectorAll<HTMLElement>(".markdown-body table").forEach((t) => {
    fit(t, "table", "scale");
  });

  document.querySelectorAll<HTMLElement>(".mermaid svg").forEach((svg) => {
    svg.style.maxWidth = "100%";
    svg.style.height = "auto";
  });

  const limit = pageHeightPx * 0.85;
  const selector =
    ".markdown-body pre, .markdown-body table, .markdown-body blockquote," +
    ".markdown-body .mermaid, .markdown-body figure, .markdown-body .markdown-alert";
  document.querySelectorAll<HTMLElement>(selector).forEach((el) => {
    if (el.offsetHeight < limit) {
      el.style.breakInside = "avoid";
    } else {
      report.breakable += 1;
    }
  });

  return report;
}
