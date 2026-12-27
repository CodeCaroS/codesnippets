# ADR 0002: Service Integration Contract

## Status

Accepted. Extended by [ADR 0008](0008-editing-without-lost-updates.md) (client use of ETags) and [ADR 0009](0009-api-contract-and-documentation.md) (OpenAPI). The ETag rule is replaced by [ADR 0014](0014-version-tags-cover-content.md).

## Date

2026-07-12

## Context

Personal OS consumes CodeSnippets as an independent authoritative service. Browser-visible credentials, copied databases, duplicated preview builders, and silent stale overwrites would violate that boundary.

## Decision

- Existing `/api/*` routes remain compatible.
- Versioned `/api/v1/*` routes expose the same operations.
- `GET /api/v1/capabilities` reports supported features and limits.
- Every response carries `X-Request-ID` and `X-CodeSnippets-API-Version`.
- A configured `CODESNIPPETS_API_TOKEN` protects all data and mutation routes with bearer authentication. Health, capabilities, and API docs remain public and contain no snippet data.
- Tokens shorter than 24 characters are rejected at application startup.
- Snippet responses carry an ETag derived from the authoritative ID and update timestamp.
- `PATCH` accepts `If-Match`; stale mutations return `412 PRECONDITION_FAILED` and do not overwrite the current snippet.
- Preview documents remain generated only by CodeSnippets. The console bridge includes log, info, warn, error, uncaught errors, and unhandled promise rejections.

## Alternatives Considered

- Share the SQLite file with Personal OS: rejected, because two applications would write without common validation.
- Give the browser a token: rejected, because every script in the page could read it.
- Last write wins: rejected, because an agent and a person edit the same snippets.

## Consequences

- Local deployments without a token remain backward compatible.
- Service-integrated deployments can keep the credential in a server-side BFF.
- Clients that need overwrite protection must retain and send the ETag.
- Capabilities can evolve without clients assuming unsupported operations.
- The browser client and Personal OS can edit the same snippet without silent overwrites.
- The standalone browser client is intended for tokenless loopback mode until CodeSnippets gains user-bound authentication or its own BFF.

## References

- [server/src/api/routes/snippets.ts](../../server/src/api/routes/snippets.ts)
- [server/src/api/middleware/authentication.ts](../../server/src/api/middleware/authentication.ts)
- [server/src/api/etag.ts](../../server/src/api/etag.ts)
