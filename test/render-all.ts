// Renders every sample plus the real-world acceptance set into out/.
// Run directly:  node test/render-all.ts [--real]

import { readdirSync, mkdirSync, existsSync, readFileSync } from "node:fs";
import { join, basename, extname, dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { convert } from "../src/cli.ts";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
export const SAMPLES = join(ROOT, "samples");
export const OUT = join(ROOT, "out");

// Real documents are the strongest acceptance test, but their paths name private
// client work, so the list lives in a gitignored file rather than in the repo.
// Create real-world.local.json next to this file as an array of absolute paths:
//   ["/abs/path/one.md", "/abs/path/two.md"]
const REAL_WORLD_LIST = join(ROOT, "test", "real-world.local.json");

/**
 * Load the local acceptance document list.
 *
 * Returns an empty array when the file is absent, so `--real` degrades to a
 * no-op on a machine that does not have those documents.
 */
export function realWorldFiles(): string[] {
  if (!existsSync(REAL_WORLD_LIST)) return [];
  try {
    const parsed: unknown = JSON.parse(readFileSync(REAL_WORLD_LIST, "utf8"));
    return Array.isArray(parsed) ? (parsed as string[]) : [];
  } catch (err) {
    console.error(`  bad ${REAL_WORLD_LIST}: ${(err as Error).message}`);
    return [];
  }
}

export interface RenderRecord {
  name: string;
  input: string;
  pdf: string;
  warnings: string[];
  infos: string[];
}

export function sampleFiles(): string[] {
  return readdirSync(SAMPLES)
    .filter((f) => extname(f) === ".md")
    .sort()
    .map((f) => join(SAMPLES, f));
}

/**
 * Render a list of markdown files into out/, collecting diagnostics per file.
 *
 * Args:
 *   inputs (string[]): absolute markdown paths. Missing files are skipped.
 *   prefix (string): filename prefix for the produced PDFs, keeping the
 *     real-world set from colliding with same-named samples.
 *
 * Returns:
 *   Promise<RenderRecord[]> with keys:
 *     name (string), input (string), pdf (string),
 *     warnings (string[]), infos (string[])
 */
export async function renderAll(
  inputs: string[],
  prefix = "",
): Promise<RenderRecord[]> {
  mkdirSync(OUT, { recursive: true });
  const records: RenderRecord[] = [];

  for (const input of inputs) {
    if (!existsSync(input)) {
      console.log(`  skip   ${basename(input)} (not present on this machine)`);
      continue;
    }
    // Include the parent directory: README.md is not a unique name across the
    // real-world set, and a collision silently overwrites an earlier render.
    const stem = basename(input, extname(input));
    const name = prefix
      ? `${prefix}${basename(dirname(input))}-${stem}`
      : stem;
    const pdf = join(OUT, `${name}.pdf`);

    const { diagnostics } = await convert(input, pdf, {});
    const warnings = diagnostics.warnings.map((d) => `${d.category}: ${d.message}`);
    const infos = diagnostics.entries
      .filter((d) => d.level === "info")
      .map((d) => `${d.category}: ${d.message}`);

    records.push({ name, input, pdf, warnings, infos });
    const mark = warnings.length ? `${warnings.length} warn` : "ok";
    console.log(`  ${mark.padEnd(7)} ${name}.pdf`);
  }

  return records;
}

if (import.meta.filename === process.argv[1]) {
  const includeReal = process.argv.includes("--real");
  console.log("samples:");
  await renderAll(sampleFiles());
  if (includeReal) {
    const real = realWorldFiles();
    console.log(
      real.length
        ? "\nreal-world documents:"
        : "\nno test/real-world.local.json - skipping real-world documents",
    );
    if (real.length) await renderAll(real, "real-");
  }
  console.log(`\nwrote PDFs to ${OUT}`);
}
