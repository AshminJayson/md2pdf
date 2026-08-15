import puppeteer, { type Browser } from "puppeteer";
import { writeFileSync, existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import type { Config } from "../config.ts";
import type { Diagnostics } from "../diagnostics.ts";
import { layoutPass, type LayoutReport, type LayoutParams } from "./layout.ts";

const SYSTEM_CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";

// Chrome lays print pages out in CSS px at 96dpi.
const PAGE_PX: Record<string, { w: number; h: number }> = {
  A4: { w: 794, h: 1123 },
  A3: { w: 1123, h: 1587 },
  Letter: { w: 816, h: 1056 },
  Legal: { w: 816, h: 1344 },
};

export interface MermaidResult {
  index: number;
  error?: string;
}

/**
 * Resolve which Chrome to drive.
 *
 * Order: MD2PDF_CHROME, then Puppeteer's own bundled download, then the
 * installed Google Chrome. The bundled browser is preferred for reproducibility,
 * but it is skipped at install time here, so the system app is the usual answer.
 */
export function chromePath(): string | undefined {
  const override = process.env.MD2PDF_CHROME;
  if (override) return override;
  try {
    const bundled = puppeteer.executablePath();
    if (typeof bundled === "string" && bundled && existsSync(bundled)) return bundled;
  } catch {
    // Puppeteer throws when no browser was downloaded.
  }
  if (existsSync(SYSTEM_CHROME)) return SYSTEM_CHROME;
  return undefined;
}

// 10mm at 96dpi. Below this, consumer printers clip into the content and a
// bound or stapled deliverable loses text in the gutter, so it is a floor rather
// than a default: an explicit smaller --margin is raised to it and reported.
const MIN_MARGIN_PX = (10 / 25.4) * 96;
const DEFAULT_MARGIN_PX = (15 / 25.4) * 96;

const FOOTER_PX = 24;

/**
 * Parse a CSS-style margin into px, then clamp to the printable minimum.
 *
 * Args:
 *   margin (string): value with an optional mm/cm/in/px unit; bare numbers are
 *     read as mm.
 *   diagnostics (Diagnostics): receives a warning when the value is
 *     unparseable or below the floor.
 *
 * Returns:
 *   number: margin in CSS px, never below MIN_MARGIN_PX.
 */
function marginToPx(margin: string, diagnostics: Diagnostics): number {
  const m = /^([\d.]+)(mm|cm|in|px)?$/.exec(margin.trim());
  if (!m) {
    diagnostics.warn(
      "layout",
      `margin "${margin}" is not a valid length - using 15mm`,
    );
    return DEFAULT_MARGIN_PX;
  }

  const value = parseFloat(m[1]);
  let px: number;
  switch (m[2]) {
    case "cm":
      px = (value / 2.54) * 96;
      break;
    case "in":
      px = value * 96;
      break;
    case "px":
      px = value;
      break;
    default:
      px = (value / 25.4) * 96;
  }

  if (px < MIN_MARGIN_PX) {
    diagnostics.warn(
      "layout",
      `margin ${margin} is below the 10mm printable minimum - raised to 10mm`,
    );
    return MIN_MARGIN_PX;
  }
  return px;
}

/**
 * Footer band: document title on the left, "Page N of M" on the right.
 *
 * Padding is the resolved margin rather than a fixed value, so the footer's
 * edges line up with the text block at any --margin.
 */
function footerTemplate(title: string, marginPx: number): string {
  return `<div style="font-size:8px;width:100%;padding:0 ${marginPx}px;color:#57606a;
    font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;
    display:flex;justify-content:space-between;">
    <span>${title.replace(/[<>&]/g, "")}</span>
    <span>Page <span class="pageNumber"></span> of <span class="totalPages"></span></span>
  </div>`;
}

/**
 * Render an assembled HTML document to a PDF file.
 *
 * Steps, in the order they must happen:
 *   1. Write the HTML to a temp file and navigate to it over file://, so the
 *      inlined mermaid bundle executes with a document origin.
 *   2. Await document.fonts.ready, so measurement sees final metrics.
 *   3. Run mermaid with startOnLoad disabled, one diagram at a time, so a single
 *      malformed diagram cannot abort the rest. Failures become visible error
 *      boxes carrying the original source.
 *   4. emulateMediaType('print') BEFORE measuring - print CSS changes widths.
 *   5. Run the layout pass (fit-to-width, smart break-inside, open details).
 *   6. page.pdf() with margins matching the ones the layout pass assumed.
 *
 * Args:
 *   html (string): complete self-contained document.
 *   outputPath (string): destination .pdf path.
 *   config (Config): page format, margins, code wrap, page numbers.
 *   diagnostics (Diagnostics): collector for mermaid and layout degradations.
 *   title (string): used in the footer template.
 *
 * Returns:
 *   Promise<void>. Writes outputPath as a side effect.
 */
export async function renderPdf(
  html: string,
  outputPath: string,
  config: Config,
  diagnostics: Diagnostics,
  title: string,
): Promise<void> {
  const executablePath = chromePath();
  if (!executablePath) {
    throw new Error(
      "no Chrome found. Install Google Chrome, or set MD2PDF_CHROME to a Chrome binary.",
    );
  }

  const tmp = mkdtempSync(join(tmpdir(), "md2pdf-"));
  const htmlPath = join(tmp, "doc.html");
  writeFileSync(htmlPath, html, "utf8");

  let browser: Browser | undefined;
  try {
    browser = await puppeteer.launch({
      executablePath,
      headless: true,
      args: ["--allow-file-access-from-files", "--font-render-hinting=none"],
    });
    const page = await browser.newPage();

    page.on("pageerror", (err) => {
      diagnostics.warn("chrome", `page error: ${err.message}`);
    });

    const geom = PAGE_PX[config.format] ?? PAGE_PX.A4;
    const marginPx = marginToPx(config.margin, diagnostics);
    const pageW = (config.landscape ? geom.h : geom.w) - marginPx * 2;
    const pageH =
      (config.landscape ? geom.w : geom.h) -
      marginPx * 2 -
      (config.pageNumbers ? FOOTER_PX : 0);

    // The layout pass measures against the printable box, so the browser must
    // lay the document out at exactly that width. Chrome's print layout uses the
    // page box, but evaluate() sees the screen layout viewport - if the two
    // disagree, every measurement is wrong and content is needlessly shrunk.
    await page.setViewport({
      width: Math.round(pageW),
      height: Math.round(pageH),
      deviceScaleFactor: 1,
    });

    await page.goto(pathToFileURL(htmlPath).href, { waitUntil: "load" });
    await page.evaluate(() => document.fonts.ready.then(() => undefined));

    const mermaidResults = await page.evaluate(
      runMermaidSource,
      /dark/i.test(config.theme) ? "dark" : "default",
    );
    for (const r of mermaidResults) {
      if (r.error) {
        diagnostics.warn(
          "mermaid",
          `diagram ${r.index + 1}: ${r.error} - rendered as error box`,
        );
      }
    }

    await page.emulateMediaType("print");

    const params: LayoutParams = {
      pageWidthPx: pageW,
      pageHeightPx: pageH,
      codeWrap: config.codeWrap,
      minFontPx: 6.5,
      scaleWarnPercent: 70,
    };

    const report: LayoutReport = await page.evaluate(
      new Function(
        "params",
        `${layoutPass.toString()}; return layoutPass(params);`,
      ) as (p: LayoutParams) => LayoutReport,
      params,
    );

    for (const s of report.scaled) {
      diagnostics.info(
        "layout",
        `${s.kind} scaled to ${s.percent}% to fit page width: ${s.label}`,
      );
    }
    for (const w of report.wrapped) {
      diagnostics.warn(
        "layout",
        `code block too wide to shrink - reflowed, which may distort alignment: ${w}`,
      );
    }
    if (report.breakable > 0) {
      diagnostics.info(
        "layout",
        `${report.breakable} block(s) exceed one page and were left splittable`,
      );
    }

    await page.pdf({
      path: outputPath,
      format: config.format,
      landscape: config.landscape,
      printBackground: true,
      preferCSSPageSize: false,
      displayHeaderFooter: config.pageNumbers,
      headerTemplate: "<div></div>",
      footerTemplate: config.pageNumbers ? footerTemplate(title, marginPx) : "<div></div>",
      // The clamped px value, not config.margin - passing the raw string here
      // would reinstate a below-minimum margin that the layout pass already
      // planned around.
      margin: {
        top: `${marginPx}px`,
        // Chrome centres the footer inside the bottom margin band, so the band
        // must exceed the footer's own height or the two collide.
        bottom: `${marginPx + (config.pageNumbers ? FOOTER_PX : 0)}px`,
        left: `${marginPx}px`,
        right: `${marginPx}px`,
      },
      tagged: true,
      outline: true,
      timeout: 120_000,
    });
  } finally {
    await browser?.close();
    rmSync(tmp, { recursive: true, force: true });
  }
}

/**
 * Browser-side mermaid driver, serialised into the page.
 *
 * Renders each .mermaid div individually rather than via a single mermaid.run()
 * over all of them, because one parse error in a batch aborts the whole batch.
 * A failed diagram is replaced by a bordered error box containing the message
 * and the original source, so the failure is visible in the PDF itself as well
 * as on stderr.
 */
function runMermaidSource(themeName: string): Promise<MermaidResult[]> {
  const mermaid = (globalThis as unknown as { mermaid: any }).mermaid;
  const nodes = Array.from(document.querySelectorAll<HTMLElement>(".mermaid"));
  if (!mermaid || nodes.length === 0) return Promise.resolve([]);

  mermaid.initialize({
    startOnLoad: false,
    theme: themeName,
    securityLevel: "loose",
    // useMaxWidth stretches every diagram to fill its container, so a two-node
    // flowchart renders page-wide. Natural sizing plus the CSS max-width:100%
    // rule scales down only what genuinely overflows, matching github.com.
    flowchart: { htmlLabels: true, useMaxWidth: false },
    sequence: { useMaxWidth: false },
    gantt: { useMaxWidth: false },
    er: { useMaxWidth: false },
    pie: { useMaxWidth: false },
    class: { useMaxWidth: false },
    state: { useMaxWidth: false },
    fontFamily:
      '-apple-system, BlinkMacSystemFont, "Segoe UI", Helvetica, Arial, sans-serif',
  });

  const decode = (b64: string): string => {
    try {
      return decodeURIComponent(escape(atob(b64)));
    } catch {
      return atob(b64);
    }
  };

  // mermaid renders into a detached probe element and, on a parse error, leaves
  // its own "Syntax error in text" bomb graphic behind at body level. Its id and
  // tag vary by version, so snapshot what legitimately belongs to the document
  // and delete anything else that appears.
  const preexisting = new Set(Array.from(document.body.children));

  return (async () => {
    const results: MermaidResult[] = [];
    for (let i = 0; i < nodes.length; i++) {
      const el = nodes[i];
      const src = decode(el.getAttribute("data-mermaid-src") ?? "");
      try {
        const { svg } = await mermaid.render(`md2pdf-mermaid-${i}`, src);
        el.innerHTML = svg;
        el.setAttribute("data-processed", "true");
        results.push({ index: i });
      } catch (err) {
        const message = (err as Error)?.message ?? String(err);
        el.classList.add("md2pdf-error");
        el.textContent = "";
        const title = document.createElement("div");
        title.className = "md2pdf-error-title";
        title.textContent = `mermaid diagram ${i + 1} failed: ${message.split("\n")[0]}`;
        const pre = document.createElement("pre");
        pre.textContent = src;
        el.append(title, pre);
        results.push({ index: i, error: message.split("\n")[0] });
      }
    }
    Array.from(document.body.children).forEach((el) => {
      if (!preexisting.has(el)) el.remove();
    });
    return results;
  })();
}
