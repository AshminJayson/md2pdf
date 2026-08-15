# Tables

Tables are the most common structure in real documents, and the most common
thing a converter gets wrong.

## Empty-header metadata panel

The `| | |` idiom, used as a document header block. The blank header band must
not print.

| | |
|---|---|
| **Document** | Skyline Weather API — Release Notes |
| **Component** | Ingest service |
| **Version** | 4.2.0 |
| **Date** | 2026-08-15 |

## Eleven columns with mixed alignment

| Package | Language | Files | Build | Warnings | Lint | TODOs | Complexity | Dup% | Tests | Time |
|---|---|---:|:-:|---:|---:|---:|---:|---:|---:|---:|
| skyline-ingest | Go | 184 | PASS | 0 | 0 | 4 | 412 | 1.1% | 77.3% | 2d 4h |
| skyline-web | TypeScript | 291 | WARN | 2 | 3 | 14 | 268 | 2.6% | 54.8% | 5d 2h |
| skyline-tiles | Rust | 77 | FAIL | 9 | 6 | 31 | 745 | 3.4% | 22.5% | 11d 6h |

## Escaped pipes and inline code in cells

| Field | Type | Notes |
|---|---|---|
| `units` | `"metric" \| "imperial"` | Selects the response unit system. |
| `GET /v1/stations` | `region` (**required**, `polar`\|`temperate`\|`tropical`) | `{stations: [{id, name, region}], total}` |
| `window` | `"hourly" \| "daily" \| "monthly"` | Pipe inside code must not split the cell. |

## Long cell content

| Symptom | Resolution |
|---|---|
| Tile requests for zoom levels above 12 return a 504 after roughly thirty seconds, but only for the polar region, and only when the request arrives without a cached parent tile already present in the edge store for the surrounding bounding box. | Pre-warm the parent tile on cache miss instead of rendering children on demand, and lower the upstream timeout so the gateway fails fast. Ship the change behind a flag so the rollout does not require a coordinated release. |
| Station identifiers are compared case-sensitively on write but case-insensitively on read. | Normalise to lower case at the boundary and add a migration for existing rows. |

## Table nested inside a list item

1. First configure the gateway.

   | Setting | Value |
   |---|---|
   | Timeout | 30s |
   | Retries | 3 |

2. Then verify the health probe responds.

   - Sub-item with its own table:

     | Probe | Path |
     |---|---|
     | Liveness | `/healthz` |
     | Readiness | `/readyz` |

## Alignment markers

| Left | Centre | Right |
|:---|:---:|---:|
| a | b | c |
| longer text | centred | 1234.56 |
