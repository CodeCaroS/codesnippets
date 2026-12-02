# ADR 0009: API Contract and Documentation

## Status

Accepted

## Date

2026-12-02

## Context

The OpenAPI document listed paths without parameters, bodies or errors. Agents could not rely on it.

## Decision

- `/api/v1` is the documented API. Unversioned `/api` routes stay compatible.
- Request schemas exist once in `api/schemas.ts`. They validate requests and generate the OpenAPI 3.1 document.
- Errors use one shape: `code`, `message`, `details`, `requestId`.
- Lists are paginated (default 50, maximum 100). Creates accept `Idempotency-Key`; updates accept `If-Match`.
- Health returns `503` when the database is unavailable.
- Behavior is specified in English Gherkin under `docs/spec`; a test requires a scenario for every API operation.

## Alternatives Considered

- A hand-written document: rejected, because it had already drifted.
- GraphQL: rejected, because the resource model is small and flat.
- Remove the legacy routes: rejected, because existing scripts use them.

## Consequences

- A changed limit appears in the document automatically.
- Responses are described by hand and checked by tests only in part.
- A breaking change needs `/api/v2`.

## References

- [server/src/api/schemas.ts](../../server/src/api/schemas.ts)
- [server/src/api/openapi/spec.ts](../../server/src/api/openapi/spec.ts)
- [docs/spec/README.md](../../docs/spec/README.md)
