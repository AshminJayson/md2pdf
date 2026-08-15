# md2pdf

Markdown to PDF with GitHub-equivalent rendering. Mermaid diagrams render as
diagrams, raw HTML is honoured, emoji print in colour, and anything the renderer
cannot do exactly is reported on stderr instead of silently dropped.

Replaces the previous `pandoc --pdf-engine=xelatex` shell function, whose LaTeX
writer had no concept of mermaid (fences were typeset as verbatim code), dropped
raw HTML, and could not use colour emoji.

```bash
md2pdf README.md              # -> README.pdf
md2pdf README.md out.pdf --open
```

## How it works

```
file.md ──> unified (remark/rehype) ──> HTML + CSS ──> Puppeteer/Chrome ──> file.pdf
```

| Concern | Library | Why this one |
|---|---|---|
| Parsing | `remark-gfm` (micromark) | Reference GFM implementation — tables, task lists, footnotes are spec-exact |
| Look | `github-markdown-css` | Generated from GitHub's own stylesheet |
| Code | `shiki`, `github-light-default` | Same TextMate grammars and Primer colours GitHub uses |
| Alerts | `remark-github-blockquote-alert` | Emits GitHub's exact markup and octicons |
| Math | `remark-math` + `rehype-mathjax` | GitHub renders math with MathJax, not KaTeX |
| Diagrams | `mermaid` v11, run **in-page** | `<br/>` labels compile to SVG `<foreignObject>`, which only survives if the browser that renders is the browser that prints |
| PDF | `puppeteer` | `page.pdf()` exposes header/footer templates, outline and tagging; the raw `--print-to-pdf` flag does not |

The intermediate HTML is a **single self-contained file** — theme CSS, the
mermaid bundle, and every image inlined as a data URI. Nothing is fetched at
render time, so there is no race between the network and the print. `--html
out.html` therefore emits a portable artifact that opens standalone anywhere.

## Usage

```
md2pdf [options] <input.md> [output.pdf]        # output defaults to <input>.pdf

  --open                open the PDF when done
  --theme <name|path>   github-light (default) | github-dark | house | ./custom.css
  --format <size>       A4 (default) | Letter | Legal | A3
  --landscape           landscape orientation
  --margin <spec>       page margin, default 15mm, floor 10mm
  --toc                 generate a table of contents
  --title <text>        document title (default: first H1)
  --no-page-numbers     omit the "Page N of M" footer
  --code-wrap <mode>    scale (default) | wrap | none
  --h1-page-break       start each top-level section on a new page
  --math                enable $...$ math (off by default — see below)
  --html <file>         also write the intermediate HTML, for tuning CSS
  --watch               re-render on every save until interrupted
  --safe                sanitize raw HTML (for untrusted input)
  --strict              exit non-zero if any warning was raised

md2pdf doctor           check Chrome, poppler tools, node version
```

Settings resolve in increasing precedence: built-in defaults,
`~/.config/md2pdf/config.yaml`, a namespaced `md2pdf:` block in the document's
frontmatter, then CLI flags.

## Design decisions worth knowing

**Margins have a floor.** `--margin` is clamped to 10mm. Below that, consumer
printers clip into the content and bound copies lose text in the gutter. A
smaller value is raised and reported. The page-number footer aligns to whatever
margin is in effect.

**Math is off by default.** `--math` opts in. Enabling `$...$` inline math by
default would chew through shell fences — `$VAR`, `${...}`, `$?` — which are
vastly more common in real documents than LaTeX.

**Frontmatter never supplies the title.** Frontmatter here is usually agent-skill
metadata (`name`, `description`, a nested `metadata` mapping). The title comes
from the first H1. Only a namespaced `md2pdf:` block is read as configuration, so
it cannot collide.

**Box art is never reflowed.** A block containing box-drawing characters carries
its meaning in column alignment, so it shrinks — and, if that is not enough,
scales geometrically — but never wraps. Ordinary code blocks wrap as a last
resort, at their original font size.

**Page breaks are measured, not declared.** `break-inside: avoid` is applied only
to blocks shorter than 85% of a page. A blanket rule makes an over-tall element
jump to a fresh page and split anyway, wasting most of the preceding one.

**`<details>` is forced open.** A collapsed block would print as a bare summary
line, silently hiding its body.

## Diagnostics

Every degradation is reported. `--strict` turns any warning into a non-zero exit,
so a report build can be gated.

```
md2pdf: README.pdf (8 pages, 1.2 MB, 3.1s)
  warn  mermaid  diagram 2: Parse error on line 4 - rendered as error box
  warn  image    not found: ./docs/arch.png (resolved to /abs/docs/arch.png)
  warn  code     fence language "pseudocode" unknown - rendered unhighlighted
  info  layout   table scaled to 63% to fit page width: Stage Role Intake...
```

A mermaid diagram that fails to parse becomes a visible red error box containing
the original source, and does not abort the diagrams around it.

## Development

```bash
npm run samples             # render samples/ to out/
npm run samples -- --real   # also render the local acceptance documents
npm run check               # render samples and assert on the PDFs (59 checks)
npm run doctor
```

`samples/` is a synthetic corpus, one file per failure mode — mermaid (including
a deliberately broken diagram), box art, unicode and emoji, raw HTML, wide
tables, page breaks. Rendering against **real** documents is a much stronger
test, but their paths tend to name private work, so that list is not in the repo.
Create `test/real-world.local.json` (gitignored) with absolute paths:

```json
["/abs/path/to/architecture.md", "/abs/path/to/report.md"]
```

`--real` is a no-op when the file is absent.

`test/assert.ts` inspects the produced PDFs with poppler rather than the
intermediate HTML, because the point is to catch content lost between HTML and
paper: leaked mermaid source, dropped `<details>` bodies, tofu, clipped table
cells, missing colour-emoji font embedding, wrong page counts.

Two extraction modes are used deliberately: `pdftotext -layout` for anything
about column alignment, and reading order for content-preservation checks (in
`-layout` mode a wrapped table cell interleaves with its neighbours).

When changing rendering, rasterise and look at the result — `pdftoppm -png -r 80
out/07-unicode.pdf out/p` — text assertions cannot see a broken colour, a
collapsed margin, or a diagram that rendered as an empty box.

## Requirements

Node 24+ (runs the TypeScript directly, no build step), Google Chrome, and
poppler (`brew install poppler`) for `npm run check` and page counts.

`MD2PDF_CHROME` overrides which Chrome is driven; `md2pdf doctor` reports which
one is in use.

## Known limitations

- **Dark themes print white page margins.** Chrome does not paint the canvas
  background into `printToPDF`'s margin band. The content area is dark; the
  margins are not.
- **`--watch` watches only the markdown file.** Watching its directory would pick
  up the PDF being written (a rebuild loop) and any unwatchable entry beside it.
  Changing a referenced image needs a re-save of the markdown.
- **Remote images are not fetched.** The render is offline from a `file://` page.
  They are reported, not silently blank.
