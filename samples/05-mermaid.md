# Mermaid diagrams

## Flowchart with HTML line breaks and cylinder nodes

The construct that a LaTeX pipeline emits as verbatim code: `<br/>` inside node
labels, `[(cylinder)]` datastores, `<-->` edges and a `{diamond}` branch.

```mermaid
flowchart LR
    SRC[Weather stations<br/>telemetry feed]
    OBJ[(Object store — raw)]
    SVC[Ingest service<br/>Go]
    CAT[(Station catalogue<br/>replicated)]
    UI[Map dashboard]
    D{In catalogue?}

    SRC -->|batched push| OBJ
    OBJ --> SVC
    SVC <--> CAT
    SVC --> D
    D -->|Yes| M[Normalised reading]
    D -->|No| N[Quarantine for review]
    UI <--> SVC
```

## Sequence

```mermaid
sequenceDiagram
    participant U as Client
    participant A as API
    participant DB as Database
    U->>A: POST /v1/readings
    activate A
    A->>DB: INSERT reading
    DB-->>A: reading_id
    A-->>U: 201 Created
    deactivate A
    Note over A,DB: Retention window starts here
```

## State

```mermaid
stateDiagram-v2
    [*] --> Received
    Received --> Validated
    Validated --> Published: schema ok
    Validated --> Rejected: schema invalid
    Published --> Archived
    Archived --> [*]
```

## Entity relationship

```mermaid
erDiagram
    STATION ||--o{ READING : records
    STATION ||--|| REGION : located_in
    STATION {
        int id PK
        string name
        float elevation
    }
    READING {
        int id PK
        float temperature
    }
```

## Class

```mermaid
classDiagram
    class Validator {
        +List~Rule~ rules
        +validate(reading) Result
    }
    class Result {
        +bool ok
        +float confidence
    }
    Validator --> Result
```

## Pie

```mermaid
pie title Reading outcomes
    "Published" : 68
    "Quarantined" : 22
    "Rejected" : 10
```

## Gantt

```mermaid
gantt
    title Rollout
    dateFormat YYYY-MM-DD
    section Phase 1
    Ingest pipeline    :done, p1, 2026-01-01, 30d
    Validation         :active, p2, after p1, 45d
    section Phase 2
    Dashboard          :p3, after p2, 30d
```

## Deliberately broken diagram

This must render as a visible error box **and** raise a diagnostic. It must never
be silently dropped, and it must not abort the diagrams above or below it.

```mermaid
flowchart LR
    A[Start] --> --> B[
    this is not valid mermaid ((((
```

## A diagram after the broken one

Proves that one failure does not abort the batch.

```mermaid
flowchart TD
    X[Recovered] --> Y[Still rendering]
```
