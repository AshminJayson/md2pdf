# Unicode and emoji

## Status glyphs in table cells

Status glyphs inside table cells are the highest-stakes case: a missing glyph
prints as a tofu box in the middle of a deliverable.

| Package | Language | Files | Build | Warnings | Lint | Tests |
|---|---|---:|:-:|---:|---:|---:|
| skyline-ingest | Go | 184 | ✅ PASSED | 0 | 4 | 77.3% |
| skyline-web | TypeScript | 291 | ⚠️ WARN | 2 | 14 | 54.8% |
| skyline-tiles | Rust | 77 | ❌ FAILED | 9 | 31 | 22.5% |
| skyline-docs | Markdown | 63 | ✅ PASSED | 0 | 1 | 91.2% |

## Traffic lights and check marks

- 🟢 Healthy · 🟡 Degraded · 🟠 At risk · 🔴 Down · ⚪ Unknown · 🔵 Informational
- ✓ plain check (U+2713) · ✔ heavy check (U+2714) · ✅ button (U+2705) · ❌ cross (U+274C)
- ⚠️ warning with variation selector (U+26A0 U+FE0F) · ⚠ without
- 🛠️ 🖼️ ⏱️ ℹ️ more variation-selector pairs
- 🎯 ⭐ 🔥 🤖 📋 🔺 🦙 ❗ 🎨 assorted

## Arrows, math, and typography

The em dash — by far the most common non-ASCII character in ordinary prose —
must render cleanly, as must → ← ↔ ⇒ ↻ arrows, the middle dot ·,
the section sign §, ellipsis …, multiplication ×, ≤ ≥ ≈ ≠ ± ∈ ⋯, en dash –,
copyright ©, the command key ⌘, and triangles ▼ ▶ ► ▲ ▾ ●.

Curly quotes: “double” and ‘single’ and it’s an apostrophe.

## Devanagari, including inside code spans

The mono font must cover Devanagari too, not just the body font:

- `source_language` may come back as free-form ("Devanagari", "हिंदी")
- a transcript such as "यह कैसे काम करता है?" needs to round-trip
- terminators to split on include `. ! ? ।` where `।` is the danda

## Emoji shortcodes

GitHub expands these; the corpus does not use them, but fidelity is fidelity:
:rocket: :warning: :white_check_mark: :bug: :sparkles:

## Emoji inside code spans and fences

Inline: `status = "✅ PASSED"` and `flag = "🔴"`

```python
STATUS = {
    "pass": "✅",
    "warn": "⚠️",
    "fail": "❌",
}
print(f"{STATUS['pass']} all checks green — 0 findings")
```
