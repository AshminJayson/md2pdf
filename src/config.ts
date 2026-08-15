import { readFileSync, existsSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { parse as parseYaml } from "yaml";

export type CodeWrap = "scale" | "wrap" | "none";

export interface Config {
  theme: string;
  format: "A4" | "Letter" | "Legal" | "A3";
  landscape: boolean;
  margin: string;
  toc: boolean;
  title?: string;
  pageNumbers: boolean;
  codeWrap: CodeWrap;
  h1PageBreak: boolean;
  math: boolean;
  safe: boolean;
  strict: boolean;
}

export const DEFAULTS: Config = {
  theme: "github-light",
  format: "A4",
  landscape: false,
  margin: "15mm",
  toc: false,
  pageNumbers: true,
  codeWrap: "scale",
  h1PageBreak: false,
  // Shell fences are full of $VAR/${...}/$?, which inline math would consume.
  // Documents that genuinely contain LaTeX are the rarer case, so math is opt-in.
  math: false,
  safe: false,
  strict: false,
};

const USER_CONFIG = join(homedir(), ".config", "md2pdf", "config.yaml");

/**
 * Resolve the effective config by merging four sources in increasing precedence:
 * built-in DEFAULTS, ~/.config/md2pdf/config.yaml, the document's frontmatter,
 * and explicit CLI flags.
 *
 * Frontmatter is read only from a namespaced `md2pdf:` mapping. Frontmatter is
 * commonly tool metadata (name/description/metadata) rather than document
 * metadata, so top-level keys must never be interpreted as settings.
 *
 * Args:
 *   frontmatter (Record<string, unknown> | undefined): parsed YAML frontmatter.
 *   cli (Partial<Config>): flags the user set explicitly; undefined values are ignored.
 *
 * Returns:
 *   Config: fully populated, every key present.
 */
export function resolveConfig(
  frontmatter: Record<string, unknown> | undefined,
  cli: Partial<Config>,
): Config {
  let fromFile: Partial<Config> = {};
  if (existsSync(USER_CONFIG)) {
    fromFile = (parseYaml(readFileSync(USER_CONFIG, "utf8")) ?? {}) as Partial<Config>;
  }

  const scoped = frontmatter?.md2pdf;
  const fromDoc: Partial<Config> =
    scoped && typeof scoped === "object" ? (scoped as Partial<Config>) : {};

  const defined = <T extends object>(o: T): Partial<T> =>
    Object.fromEntries(
      Object.entries(o).filter(([, v]) => v !== undefined),
    ) as Partial<T>;

  return {
    ...DEFAULTS,
    ...defined(fromFile),
    ...defined(fromDoc),
    ...defined(cli),
  };
}
