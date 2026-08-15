# Box-drawing diagrams

Architecture drawn in box-drawing characters must never be soft-wrapped:
reflowing it destroys the diagram. The renderer shrinks the font instead, and
scales geometrically if that is not enough.

## Narrow tree, untagged fence with trailing comments

```
project/
├── main.go                          # HTTP server, middleware, route table
├── ingest/
│   ├── decode.go                    # payload -> readings
│   ├── validate.go                  # readings -> result
│   └── doc.go
├── store/
│   ├── reading.go                   # reading + audit tables
│   └── station.go
└── internal/
    ├── testutil.go
    └── ingest_test.go
```

## Medium architecture diagram

```
┌─────────────┐      ┌──────────────┐      ┌─────────────┐
│  Stations   │─────▶│ Object store │─────▶│   Ingest    │
│  telemetry  │      │    (raw)     │      │   service   │
└─────────────┘      └──────────────┘      └──────┬──────┘
                                                   │
                     ┌─────────────────────────────┼──────────────┐
                     │                             │              │
                     ▼                             ▼              ▼
              ┌─────────────┐            ┌──────────────┐  ┌────────────┐
              │   Decoder   │            │  Validator   │  │  Postgres  │
              │   (plugin)  │            │    rules     │  │ readings + │
              └─────────────┘            └──────┬───────┘  │   audit    │
                                                │          └────────────┘
                                                ▼
                                         ┌────────────┐
                                         │  Station   │
                                         │ catalogue  │
                                         └────────────┘
```

## Wide diagram — 150+ columns, the fit-to-width stress case

```
┌──────────────┐   ┌──────────────┐   ┌──────────────┐   ┌──────────────┐   ┌──────────────┐   ┌──────────────┐   ┌──────────────┐   ┌──────────────┐
│     CDN      │──▶│   Firewall   │──▶│ Load balancer│──▶│   Service    │──▶│  Pod (api)   │──▶│  Conn proxy  │──▶│   Primary    │──▶│   Replica    │
│  edge cache  │   │   rulesets   │   │  cross-zone  │   │  ClusterIP   │   │  4 replicas  │   │  pool of 32  │   │  multi-zone  │   │   read-only  │
└──────────────┘   └──────────────┘   └──────────────┘   └──────────────┘   └──────────────┘   └──────────────┘   └──────────────┘   └──────────────┘
       │                  │                  │                  │                  │                  │                  │                  │
       ▼                  ▼                  ▼                  ▼                  ▼                  ▼                  ▼                  ▼
  access logs        blocked reqs        target health      endpoint slice     container logs     pool metrics       slow query log     replica lag
```

## Very long single line inside a fence

```
2026-08-15T11:09:15.482Z  INFO  [ingest.validate]  batch_id=8842193 station_ref=STN00099213 stage=validation decision=PUBLISHED score=0.0142 threshold=0.8500 elapsed_ms=417 catalogue_version=2026-08-14 operator=system trace_id=b7f2c9e1-4a3d-4e88-9f21-6c0d5a8e7b31
```
