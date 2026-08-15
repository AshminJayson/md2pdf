# Code blocks

The languages a documentation converter actually meets: shell, config, and a
spread of application languages.

## bash — shell variables must never be read as math

```bash
export API_TOKEN='redacted'
rc=$?
echo "$(guard 2>&1)" | tee -a "${LOG_DIR:-/tmp}/guard.log"
for f in skyline-ingest skyline-web; do
  aws s3 cp "s3://bucket/$f/report.pdf" "./$f/" --sse aws:kms
done
sed -i "s|allowed_origins = \[\"app.example.com\"\]|allowed_origins = []|" main.tf
```

## python

```python
from dataclasses import dataclass

@dataclass(frozen=True)
class Result:
    ok: bool
    confidence: float

    def explain(self) -> str:
        """Return a one-line human summary of this result."""
        return f"{'ok' if self.ok else 'failed'} at {self.confidence:.4f}"
```

## hcl

```hcl
module "tile_cache" {
  source  = "./modules/cache"
  version = "~> 3.1"

  name     = local.cache_name
  engine   = "redis"
  replicas = 2

  eviction = {
    policy    = "allkeys-lru"
    max_bytes = 4 * 1024 * 1024 * 1024
  }
}
```

## sql

```sql
SELECT s.id, s.region, COUNT(r.id) AS readings
FROM stations s
LEFT JOIN readings r ON r.station_id = s.id
WHERE r.taken_at >= NOW() - INTERVAL '30 days'
GROUP BY s.id, s.region
HAVING COUNT(r.id) > 0
ORDER BY s.region DESC;
```

## tsx

```tsx
export function StatusBadge({ state }: { state: "pass" | "warn" | "fail" }) {
  const tone = { pass: "green", warn: "amber", fail: "red" }[state];
  return <span className={`badge badge--${tone}`}>{state.toUpperCase()}</span>;
}
```

## Aliased fence languages

`sh`, `shell`, `console`, `hcl2`, `jsonc`, `dotenv` and `text` are not shiki
grammar names but map cleanly onto ones that are, so they highlight silently.

```hcl2
this_is = "mapped onto the hcl grammar"
```

## An unknown fence language

Must render as plain preformatted text and raise a diagnostic naming the tag.

```pseudocode
# no such shiki grammar
procedure validate(reading): return result
```

## Untagged fence

```
No language tag. Left unhighlighted deliberately.
GET /admin/reference/categories?domain=notice
```

## Tabs and trailing whitespace

```make
build:
	docker build -t vf-api:latest .
test:
	uv run pytest -q
```

## Long lines — 200+ characters

```json
{"trace_id":"b7f2c9e1-4a3d-4e88-9f21-6c0d5a8e7b31","batch_id":8842193,"station_ref":"STN00099213","stage":"validation","decision":"PUBLISHED","score":0.0142,"threshold":0.85,"elapsed_ms":417,"catalogue_version":"2026-08-14"}
```

## Inline code with awkward content

Use `git log --format='%H %s'`, check `${VAR:-default}`, and note that
`a | b | c` contains pipes while `<div class="x">` contains angle brackets.
