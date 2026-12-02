# ADR 0005: Ports and Adapters in the Server

## Status

Accepted. Documented on 2026-12-02 from code and history; the alternatives were assessed then, not recorded at the time.

## Date

2026-07-09

## Context

Snippet rules must be testable without HTTP or SQLite, and storage must stay replaceable.

## Decision

- Layers: `domain`, `application` (use cases), `infrastructure` (adapters), `api` (HTTP), `config`.
- Dependencies point inwards. Repositories and the preview builder are ports.
- `api/server.ts` is the composition root; `index.ts` owns process lifetime.
- Use cases that only forward to another are merged, not kept for symmetry.

## Alternatives Considered

- Route handlers with direct SQL: rejected, because rules would need HTTP tests.
- A dependency-injection container: rejected, because one composition function is enough.

## Consequences

- Use cases run against an in-memory repository in tests.
- Small features touch several files.
- `server/dist/api/server.js` is imported by a Personal OS test and must keep its path.

## References

- [server/src/api/server.ts](../../server/src/api/server.ts)
- [server/src/domain/snippet-repository.ts](../../server/src/domain/snippet-repository.ts)
