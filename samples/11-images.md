# Images

Paths resolve relative to this markdown file, never to the working directory.
Documents that reference assets in sibling directories break entirely under a
CWD-relative lookup, and do so silently.

## Relative PNG

![A rendered page, used here as a real raster asset.](assets/screenshot.png)

## Relative SVG

![The md2pdf logo](assets/logo.svg)

## Missing image — must be visible and reported

The renderer must not emit a blank space here. A missing asset in a client
deliverable has to be obvious in the PDF and named on stderr.

![alt text](assets/does-not-exist.png)

## Remote image — must be reported, not silently blank

The render runs offline from a file:// page, so this cannot load.

![A remote badge](https://img.shields.io/badge/build-passing-brightgreen)

## HTML img with an explicit width

<img src="assets/logo.svg" width="120" alt="Half-size logo">

## Image inside a table cell

| Component | Diagram |
|---|---|
| Logo | ![logo](assets/logo.svg) |

## Image inside a link

[![clickable logo](assets/logo.svg)](https://github.com)
