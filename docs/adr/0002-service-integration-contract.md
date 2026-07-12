# ADR 0002: Service Integration Contract

## Status

Accepted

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

## Consequences

- Local deployments without a token remain backward compatible.
- Service-integrated deployments can keep the credential in a server-side BFF.
- Clients that need overwrite protection must retain and send the ETag.
- Capabilities can evolve without clients assuming unsupported operations.
- The standalone browser client is intended for tokenless loopback mode until CodeSnippets gains user-bound authentication or its own BFF.
