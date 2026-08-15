// Degradation reporting. The old pandoc pipeline's central failure was silence:
// mermaid became verbatim code and raw HTML vanished with a zero exit status.
// Everything the renderer cannot do exactly is recorded here and printed.

export type Level = "warn" | "info";

export type Category =
  | "mermaid"
  | "image"
  | "code"
  | "layout"
  | "html"
  | "markdown"
  | "font"
  | "chrome";

export interface Diagnostic {
  level: Level;
  category: Category;
  message: string;
}

export class Diagnostics {
  readonly entries: Diagnostic[] = [];

  warn(category: Category, message: string): void {
    this.entries.push({ level: "warn", category, message });
  }

  info(category: Category, message: string): void {
    this.entries.push({ level: "info", category, message });
  }

  get warnings(): Diagnostic[] {
    return this.entries.filter((e) => e.level === "warn");
  }

  /**
   * Render the collected diagnostics as human-readable stderr lines.
   *
   * Groups nothing and sorts nothing: emission order is chronological through the
   * pipeline (markdown parse, then render, then layout), which is the order that
   * makes a cascading failure readable. Returns an empty string when clean so the
   * caller can skip printing entirely.
   */
  format(): string {
    if (this.entries.length === 0) return "";
    const width = Math.max(...this.entries.map((e) => e.category.length));
    return this.entries
      .map(
        (e) =>
          `  ${e.level.padEnd(4)}  ${e.category.padEnd(width)}  ${e.message}`,
      )
      .join("\n");
  }
}
