// Renders the sample corpus and asserts on the resulting PDFs.
// Run directly:  node test/assert.ts
//
// Text assertions use poppler's pdftotext, so they check the real PDF text
// layer rather than the intermediate HTML - the point is to catch content that
// was dropped or clipped between HTML and paper.

import { execFileSync } from "node:child_process";
import { join } from "node:path";
import { renderAll, sampleFiles, OUT, SAMPLES, type RenderRecord } from "./render-all.ts";

interface Check {
  name: string;
  pass: boolean;
  detail?: string;
}

const results: Check[] = [];

function check(name: string, pass: boolean, detail?: string): void {
  results.push({ name, pass, detail });
}

function text(pdf: string): string {
  return execFileSync("pdftotext", ["-layout", pdf, "-"], {
    encoding: "utf8",
    maxBuffer: 32 * 1024 * 1024,
  });
}

/**
 * Extract in reading order (no -layout) and collapse whitespace, for assertions
 * about content *preservation*.
 *
 * Two separate reasons the -layout text cannot be used for these:
 *   - Fitting a wide table or a 200-char line to the page legitimately wraps it,
 *     splitting a phrase across lines.
 *   - In -layout mode a table cell that wraps has its continuation interleaved
 *     with the neighbouring columns' continuations, so flattening that text
 *     scrambles the row. Reading order keeps each cell contiguous.
 *
 * Checks that genuinely care about column alignment - the box-art ones - use
 * text() with -layout instead, which is the whole point of that mode.
 */
function flatText(pdf: string): string {
  return execFileSync("pdftotext", [pdf, "-"], {
    encoding: "utf8",
    maxBuffer: 32 * 1024 * 1024,
  }).replace(/\s+/g, "");
}

function fonts(pdf: string): string {
  return execFileSync("pdffonts", [pdf], { encoding: "utf8" });
}

function pages(pdf: string): number {
  const out = execFileSync("pdfinfo", [pdf], { encoding: "utf8" });
  return Number(/^Pages:\s+(\d+)/m.exec(out)?.[1] ?? 0);
}

const pdf = (name: string): string => join(OUT, `${name}.pdf`);

console.log("rendering samples...");
const records: RenderRecord[] = await renderAll(sampleFiles());
const byName = new Map(records.map((r) => [r.name, r]));
console.log("\nchecking...\n");

// 1. Mermaid became diagrams, not code. If any of these strings survive into the
//    text layer, a fence was typeset verbatim exactly as pandoc did.
{
  const t = text(pdf("05-mermaid"));
  const leaks = ["flowchart LR", "sequenceDiagram", "stateDiagram-v2", "erDiagram", "pie title"]
    .filter((s) => t.includes(s));
  // The error box legitimately shows the source of the one broken diagram.
  const allowed = leaks.filter((s) => s !== "flowchart LR");
  check(
    "mermaid: diagram sources are not typeset as text",
    allowed.length === 0,
    allowed.join(", "),
  );
  check(
    "mermaid: rendered diagram labels present",
    ["Recovered", "Still rendering", "Quarantine for review"].every((s) => t.includes(s)),
  );
}

// 2. A broken diagram must be reported, and must not abort the ones after it.
{
  const r = byName.get("05-mermaid");
  check(
    "mermaid: broken diagram raises a diagnostic",
    (r?.warnings ?? []).some((w) => w.startsWith("mermaid:")),
    JSON.stringify(r?.warnings ?? []),
  );
  check(
    "mermaid: failure does not abort later diagrams",
    (r?.warnings ?? []).filter((w) => w.startsWith("mermaid:")).length === 1,
  );
}

// 3. Raw HTML was parsed, not escaped or swallowed.
{
  const t = text(pdf("06-html"));
  check("html: <details> body printed (forced open)", t.includes("resolutionMode"));
  check("html: <br/> inside a table cell", t.includes("one per zone"));
  check("html: HTML table rendered", t.includes("Rendering"));
  check("html: comments stripped", !t.includes("BEGIN_GENERATED"));
  check(
    "html: code span containing <table> stayed literal",
    t.includes("is_active") && t.includes("</article>"),
    "a loose raw-HTML pass would swallow the rest of the document here",
  );
  check("html: no escaped markup leaked", !t.includes("&lt;") && !t.includes("&amp;lt;"));
}

// 4. Unicode coverage. Colour emoji in report tables is the highest-stakes case.
{
  const t = text(pdf("07-unicode"));
  const f = fonts(pdf("07-unicode"));
  check("unicode: colour emoji font embedded", /Emoji/i.test(f), f.split("\n").length + " faces");
  check("unicode: Devanagari font embedded", /Devanagari/i.test(f));
  check(
    "unicode: status glyphs present in table cells",
    ["✅", "⚠️", "❌", "🟢"].every((g) => t.includes(g)),
  );
  check(
    "unicode: symbols and arrows present",
    ["→", "⇒", "≤", "⋯", "§", "—", "⌘"].every((g) => t.includes(g)),
  );
  check("unicode: Devanagari text present", t.includes("हिंदी") && t.includes("।"));
  check("unicode: no replacement characters", !t.includes("�"));
}

// 5. Box art keeps its alignment. Reflowing would break the runs of ─ apart.
{
  const t = text(pdf("13-boxart"));
  const longestRun = Math.max(0, ...(t.match(/─+/g) ?? []).map((m) => m.length));
  check(
    "boxart: long horizontal runs intact (not reflowed)",
    longestRun >= 14,
    `longest ─ run = ${longestRun}`,
  );
  check("boxart: tree connectors present", t.includes("├") && t.includes("└"));
  const r = byName.get("13-boxart");
  check(
    "boxart: no box-drawing block was reflowed",
    !(r?.warnings ?? []).some((w) => w.includes("box-art")),
  );
}

// 6. Wide content was fitted rather than clipped.
{
  const t = text(pdf("03-tables"));
  const flat = flatText(pdf("03-tables"));
  check(
    "tables: 11-column table fully present",
    ["Complexity", "Tests", "Time", "11d6h"].every((s) => flat.includes(s)),
  );
  check("tables: escaped pipe kept inside one cell", flat.includes('"metric"|"imperial"'));
  check("tables: nested-in-list table rendered", t.includes("/readyz"));
  check(
    "tables: long cell content not truncated",
    flat.includes("rolloutdoesnotrequireacoordinatedrelease"),
  );
  check("tables: empty header band not printed", !/^\s*\|\s*\|\s*$/m.test(t));
}

// 7. Code blocks survive intact, and unknown languages are reported.
{
  const t = text(pdf("04-code"));
  const r = byName.get("04-code");
  check("code: shell variables untouched", t.includes("${LOG_DIR:-/tmp}") && t.includes("rc=$?"));
  // Head and tail checked separately rather than as one string: the line wraps
  // mid-UUID, and pdftotext's reading-order mode strips the trailing hyphen at
  // the break as if it were hyphenation. The -layout text confirms the hyphen is
  // really in the PDF, so the loss is in the extractor, not the render.
  const flat = flatText(pdf("04-code"));
  check(
    "code: 200-char JSON line content preserved",
    flat.includes('{"trace_id":"b7f2c9e1') &&
      flat.includes("6c0d5a8e7b31") &&
      flat.includes('"catalogue_version":"2026-08-14"}'),
  );
  check(
    "code: wrapped line keeps its break hyphen",
    text(pdf("04-code")).includes("4a3d-4e88-9f21-"),
  );
  check(
    "code: unknown fence language reported",
    (r?.warnings ?? []).some((w) => w.includes("pseudocode")),
    JSON.stringify(r?.warnings ?? []),
  );
  check(
    "code: aliased fence language highlights silently",
    !(r?.warnings ?? []).some((w) => w.includes("hcl2")),
  );
}

// 8. Math stays off, so shell syntax is never eaten.
{
  const t = text(pdf("10-misc"));
  check("math: $HOME and $? left literal", t.includes("$HOME") && t.includes("$?"));
  check("math: price range left literal", t.includes("$5 to $10"));
  check("gfm: footnotes rendered", t.includes("The first footnote"));
  check("gfm: entities decoded", t.includes("©") && t.includes("…"));
}

// 9. Images resolve relative to the markdown file, and gaps are reported.
{
  const r = byName.get("11-images");
  const w = r?.warnings ?? [];
  check("images: missing file reported", w.some((x) => x.includes("does-not-exist")));
  check("images: remote image reported", w.some((x) => x.includes("shields.io")));
  check(
    "images: present files not reported as missing",
    !w.some((x) => x.includes("logo.svg") || x.includes("screenshot.png")),
    JSON.stringify(w),
  );
  check("images: embedded assets make a non-trivial PDF", pages(pdf("11-images")) >= 1);
}

// 10. Lists and CommonMark edge cases.
{
  const t = text(pdf("02-lists"));
  check("lists: list without preceding blank line became a list", t.includes("first item"));
  check("lists: six-level nesting reached", t.includes("Level 6"));
  check(
    "lists: intraword underscores not italicised",
    t.includes("rds_skip_final_snapshot") && t.includes("some_var_name"),
  );
}

// 11. Pagination sanity - break rules must not explode or collapse the document.
{
  const p = pages(pdf("12-pagebreaks"));
  check("pagebreaks: page count within expected bounds", p >= 3 && p <= 7, `${p} pages`);
  const r = byName.get("12-pagebreaks");
  check(
    "pagebreaks: over-tall block left splittable",
    (r?.infos ?? []).some((i) => i.includes("splittable")),
  );
}

// 12. Margins. A printable floor is enforced regardless of what was asked for,
//     since below ~10mm consumer printers clip and bound copies lose the gutter.
{
  const { convert } = await import("../src/cli.ts");
  const leftmost = (p: string): number => {
    const out = execFileSync("pdftotext", ["-bbox", p, "-"], { encoding: "utf8" });
    const xs = [...out.matchAll(/xMin="([\d.]+)"/g)].map((m) => Number(m[1]));
    return Math.min(...xs);
  };
  const PT_PER_MM = 72 / 25.4;

  const clamped = join(OUT, "margin-clamped.pdf");
  const r1 = await convert(join(SAMPLES, "01-basic.md"), clamped, { margin: "0" });
  check(
    "margin: below-minimum value is reported",
    r1.diagnostics.warnings.some((d) => d.message.includes("printable minimum")),
  );
  check(
    "margin: below-minimum value clamped to 10mm",
    Math.abs(leftmost(clamped) - 10 * PT_PER_MM) < 2,
    `leftmost text at ${leftmost(clamped).toFixed(1)}pt, expected ~${(10 * PT_PER_MM).toFixed(1)}pt`,
  );

  const wide = join(OUT, "margin-wide.pdf");
  await convert(join(SAMPLES, "01-basic.md"), wide, { margin: "25mm" });
  check(
    "margin: explicit larger value honoured",
    Math.abs(leftmost(wide) - 25 * PT_PER_MM) < 2,
    `leftmost text at ${leftmost(wide).toFixed(1)}pt`,
  );

  const dflt = join(OUT, "margin-default.pdf");
  await convert(join(SAMPLES, "01-basic.md"), dflt, {});
  check(
    "margin: default is 15mm",
    Math.abs(leftmost(dflt) - 15 * PT_PER_MM) < 2,
    `leftmost text at ${leftmost(dflt).toFixed(1)}pt`,
  );

  const bad = join(OUT, "margin-bad.pdf");
  const r2 = await convert(join(SAMPLES, "01-basic.md"), bad, { margin: "wide" });
  check(
    "margin: unparseable value falls back and is reported",
    r2.diagnostics.warnings.some((d) => d.message.includes("not a valid length")),
  );
}

// 13. Every sample produced a real PDF.
for (const r of records) {
  const p = pages(r.pdf);
  check(`render: ${r.name} produced ${p} page(s)`, p > 0);
}

// --- report ---
const failed = results.filter((r) => !r.pass);
for (const r of results) {
  console.log(`  ${r.pass ? "PASS" : "FAIL"}  ${r.name}${r.detail ? `  [${r.detail}]` : ""}`);
}
console.log(`\n${results.length - failed.length}/${results.length} checks passed`);

if (failed.length > 0) {
  console.log("\nfailures:");
  for (const f of failed) console.log(`  ${f.name}${f.detail ? `  [${f.detail}]` : ""}`);
  process.exitCode = 1;
}
