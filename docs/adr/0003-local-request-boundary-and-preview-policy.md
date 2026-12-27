# ADR 0003: Local Request Boundary and Preview Policy

## Status

Accepted. Extended by [ADR 0015](0015-previews-cannot-navigate.md) (navigation of the preview frame).

## Date

2026-12-02

## Context

ADR 0001 relies on loopback binding. That stops other machines, but not websites in the user's own browser:

- DNS rebinding lets a foreign website read the tokenless API under its own host name.
- Body-less `POST` routes (archive, favorite, duplicate) are CORS-simple, so any website could trigger them.
- Snippet code in the preview could call services on this machine or the local network.
- Request bodies were parsed before rate limiting and authentication.
- In-memory idempotency and rate-limit state grew without bound.
- Backups above 1 MB could be exported but not imported, and a failed import left partial data.

## Decision

- Every request must carry an allowed `Host` (loopback names plus `ALLOWED_HOSTS`). The server image sets `ALLOWED_HOSTS=codesnippets-server` for service networks.
- A present `Origin` must be same-origin or listed in `ALLOWED_ORIGINS` (default: port 5173 on loopback). `Origin: null` is rejected. Cross-site requests without `Origin` are rejected through `Sec-Fetch-Site`. Non-browser clients send neither header and are unaffected.
- Order: request context, security headers, host/origin guard, rate limit, authentication, body parsing, validation.
- Preview documents carry their own Content Security Policy: only `https:` resources, no frames, forms or base changes. Built-in CDN templates pin exact versions with Subresource Integrity.
- Source URLs must be `http(s)`.
- Import runs in one transaction and accepts up to 50 MB; all other bodies stay at 1 MB.
- Idempotency records are limited to 1,000 entries and 24 hours. They remain in memory and do not survive a restart.
- Pagination runs in SQL. Update timestamps strictly increase, so ETags never repeat.
- The server container drops to the `node` user after taking ownership of `/data`.

## Alternatives Considered

- Rely on CORS alone: rejected, because CORS does not stop body-less simple requests or DNS rebinding.
- CSRF tokens: rejected, because the API has no browser session to bind them to; `Host` and `Origin` checks cover the same attacks.
- Require a token everywhere: rejected, because it breaks the tokenless local mode that ADR 0002 keeps compatible.
- Block all network access in previews: rejected, because CDN-based snippets are an intended use.

## Consequences

- Clients on other origins or host names must be allow-listed explicitly.
- Snippets that load `http:` resources, open WebSockets or embed frames no longer work in previews.
- Snippets can still send data to any `https:` endpoint. They run in an opaque origin without access to application data, but their own content can leave the machine.
- `srcdoc` previews inherit the parent page's CSP. The client therefore sets no script policy; a strict one would require serving previews from a separate origin.
- An endless loop in a snippet can freeze the browser tab; sandboxing does not limit CPU time.
- A tokenless server on a container network still trusts every peer on it and logs a warning. Set `CODESNIPPETS_API_TOKEN` there.

## References

- [server/src/api/middleware/request-guard.ts](../../server/src/api/middleware/request-guard.ts)
- [server/src/infrastructure/preview/preview-builder.ts](../../server/src/infrastructure/preview/preview-builder.ts)
- [server/src/application/idempotency-store.ts](../../server/src/application/idempotency-store.ts)
- [docker/entrypoint.sh](../../docker/entrypoint.sh)
