import { Command } from "commander";
import { readFileSync, writeFileSync, statSync, existsSync } from "node:fs";
import { resolve, basename, extname, dirname } from "node:path";
import { execFileSync } from "node:child_process";

import { resolveConfig, type Config, type CodeWrap } from "./config.ts";
import { Diagnostics } from "./diagnostics.ts";
import { renderMarkdown } from "./pipeline/markdown.ts";
import { buildHtml } from "./pipeline/html.ts";
import { renderPdf, chromePath } from "./pipeline/render.ts";

export interface ConvertResult {
  output: string;
  diagnostics: Diagnostics;
}

/**
 * Convert one markdown file to PDF.
 *
 * Reads the source, runs the unified pipeline, assembles a self-contained HTML
 * document, then drives Chrome to print it. Optionally writes the intermediate
 * HTML alongside for style debugging.
 *
 * Args:
 *   input (string): path to the .md file.
 *   output (string): path to write the .pdf.
 *   cli (Partial<Config>): explicitly-set flags.
 *   htmlOut (string | undefined): if set, also write the intermediate HTML here.
 *
 * Returns:
 *   Promise<ConvertResult> with the output path and the collected diagnostics.
 */
export async function convert(
  input: string,
  output: string,
  cli: Partial<Config>,
  htmlOut?: string,
): Promise<ConvertResult> {
  const diagnostics = new Diagnostics();
  const source = readFileSync(input, "utf8");

  // Two passes: the first only to read frontmatter so it can feed the config the
  // second pass runs under.
  const probe = await renderMarkdown(
    source,
    input,
    resolveConfig(undefined, cli),
    new Diagnostics(),
  );
  const config = resolveConfig(probe.frontmatter, cli);

  const doc = await renderMarkdown(source, input, config, diagnostics);
  const title = config.title ?? doc.title ?? basename(input, extname(input));
  const html = buildHtml(doc, config);

  if (htmlOut) writeFileSync(htmlOut, html, "utf8");

  await renderPdf(html, output, config, diagnostics, title);
  return { output, diagnostics };
}

/**
 * Re-render on every save until interrupted.
 *
 * Renders once immediately, then watches the markdown file and its directory
 * (so a changed image or included asset also triggers a rebuild). Errors are
 * printed and swallowed rather than ending the loop - a half-saved file that
 * fails to parse must not kill a long watch session.
 *
 * macOS Preview reloads a PDF whose bytes changed on disk, so opening the
 * output once with --open gives a live preview without a server.
 *
 * Args:
 *   input (string): markdown path being watched.
 *   output (string): PDF path rewritten on each change.
 *   cli (Partial<Config>): flags to apply on every render.
 *   htmlOut (string | undefined): optional intermediate HTML path.
 *   openFirst (boolean): open the PDF after the first successful render.
 */
async function watch(
  input: string,
  output: string,
  cli: Partial<Config>,
  htmlOut?: string,
  openFirst = false,
): Promise<void> {
  const { watch: chokidarWatch } = await import("chokidar");

  const once = async (): Promise<void> => {
    const started = Date.now();
    try {
      const { diagnostics } = await convert(input, output, cli, htmlOut);
      const seconds = ((Date.now() - started) / 1000).toFixed(1);
      console.error(`md2pdf: rebuilt ${basename(output)} (${seconds}s)`);
      const formatted = diagnostics.format();
      if (formatted) console.error(formatted);
    } catch (err) {
      console.error(`md2pdf: ${(err as Error).message}`);
    }
  };

  await once();
  if (openFirst && existsSync(output)) execFileSync("open", [output]);
  console.error(`md2pdf: watching ${input} (ctrl-c to stop)`);

  // Only the markdown file. Watching its directory would also pick up the PDF
  // this loop writes (a rebuild loop), and any unwatchable entry that happens to
  // live there - a unix socket in /tmp raises UNKNOWN and kills the process.
  // Changing a referenced image therefore needs a re-save of the markdown.
  const watcher = chokidarWatch(input, {
    ignoreInitial: true,
    awaitWriteFinish: { stabilityThreshold: 120, pollInterval: 30 },
  });

  watcher.on("error", (err) => {
    console.error(`md2pdf: watch error: ${(err as Error).message}`);
  });

  let running = false;
  let queued = false;
  const trigger = async (): Promise<void> => {
    if (running) {
      queued = true;
      return;
    }
    running = true;
    await once();
    running = false;
    if (queued) {
      queued = false;
      await trigger();
    }
  };

  watcher.on("change", trigger);

  await new Promise<never>(() => {});
}

function pdfPageCount(path: string): number | undefined {
  try {
    const out = execFileSync("pdfinfo", [path], { encoding: "utf8" });
    const m = /^Pages:\s+(\d+)/m.exec(out);
    return m ? Number(m[1]) : undefined;
  } catch {
    return undefined;
  }
}

function doctor(): number {
  const rows: [string, string][] = [];
  const chrome = chromePath();
  rows.push(["chrome", chrome ?? "NOT FOUND - install Chrome or set MD2PDF_CHROME"]);
  rows.push(["node", process.version]);

  for (const tool of ["pdftotext", "pdfinfo", "pdffonts", "pdftoppm"]) {
    let found = "not found (optional; needed by npm run check)";
    try {
      found = execFileSync("which", [tool], { encoding: "utf8" }).trim();
    } catch {
      /* optional */
    }
    rows.push([tool, found]);
  }

  const width = Math.max(...rows.map((r) => r[0].length));
  for (const [k, v] of rows) console.log(`${k.padEnd(width)}  ${v}`);
  return chrome ? 0 : 1;
}

export function buildProgram(): Command {
  const program = new Command();

  program
    .name("md2pdf")
    .description("Convert Markdown to PDF with GitHub-equivalent rendering")
    .argument("[input]", "input markdown file")
    .argument("[output]", "output PDF (defaults to <input>.pdf)")
    .option("--open", "open the PDF when done")
    .option("--theme <name>", "github-light | github-dark | house | path to .css")
    .option("--format <size>", "A4 | Letter | Legal | A3")
    .option("--landscape", "landscape orientation")
    .option("--margin <spec>", "page margin, e.g. 15mm")
    .option("--toc", "generate a table of contents")
    .option("--title <text>", "document title (default: first H1)")
    .option("--no-page-numbers", "omit the page-number footer")
    .option("--code-wrap <mode>", "scale | wrap | none")
    .option("--h1-page-break", "start each top-level section on a new page")
    .option("--math", "enable $...$ math (off by default: conflicts with shell $VAR)")
    .option("--html <file>", "also write the intermediate HTML")
    .option("--watch", "re-render on every save until interrupted")
    .option("--safe", "sanitize raw HTML (for untrusted input)")
    .option("--strict", "exit non-zero if any warning was raised")
    .action(async (input?: string, output?: string, opts?: Record<string, unknown>) => {
      if (input === "doctor") {
        process.exitCode = doctor();
        return;
      }
      if (!input) {
        program.help();
        return;
      }

      const inPath = resolve(input);
      if (!existsSync(inPath)) {
        console.error(`md2pdf: no such file: ${input}`);
        process.exitCode = 1;
        return;
      }

      const outPath = output
        ? resolve(output)
        : inPath.replace(/\.[^.]+$/, "") + ".pdf";

      const cli: Partial<Config> = {
        theme: opts?.theme as string | undefined,
        format: opts?.format as Config["format"] | undefined,
        landscape: opts?.landscape as boolean | undefined,
        margin: opts?.margin as string | undefined,
        toc: opts?.toc as boolean | undefined,
        title: opts?.title as string | undefined,
        pageNumbers: opts?.pageNumbers as boolean | undefined,
        codeWrap: opts?.codeWrap as CodeWrap | undefined,
        h1PageBreak: opts?.h1PageBreak as boolean | undefined,
        math: opts?.math as boolean | undefined,
        safe: opts?.safe as boolean | undefined,
        strict: opts?.strict as boolean | undefined,
      };

      if (opts?.watch) {
        await watch(
          inPath,
          outPath,
          cli,
          opts?.html as string | undefined,
          Boolean(opts?.open),
        );
        return;
      }

      const started = Date.now();
      const { diagnostics } = await convert(
        inPath,
        outPath,
        cli,
        opts?.html as string | undefined,
      );

      const size = statSync(outPath).size;
      const pages = pdfPageCount(outPath);
      const seconds = ((Date.now() - started) / 1000).toFixed(1);
      console.error(
        `md2pdf: ${outPath} (${pages ? `${pages} pages, ` : ""}` +
          `${(size / 1024).toFixed(0)} KB, ${seconds}s)`,
      );

      const formatted = diagnostics.format();
      if (formatted) console.error(formatted);

      if (opts?.open) execFileSync("open", [outPath]);
      if (opts?.strict && diagnostics.warnings.length > 0) process.exitCode = 2;
    });

  return program;
}
