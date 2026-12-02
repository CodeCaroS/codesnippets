# ADR 0011: Container Deployment

## Status

Accepted

## Date

2026-12-02

## Context

Personal OS runs CodeSnippets with Docker Compose. Earlier images ran as root and contained development dependencies. Existing volumes belong to root.

## Decision

- One Dockerfile with the targets `server` and `client`. Compose files elsewhere depend on these names.
- `0.0.0.0` is allowed only with `ALLOW_NON_LOOPBACK_HOST=true`. Ports are published on loopback.
- The entrypoint gives `/data` to `node` and then drops privileges with `no-new-privs`.
- The server image has production dependencies only and a health check.
- nginx serves the client and proxies `/api`, keeping the original `Host` for the origin check.
- The server closes the database on `SIGTERM`.

## Alternatives Considered

- `USER node` in the image: rejected, because it cannot open existing root-owned volumes.
- One image for both parts: rejected, because client and API are replaced independently.
- Serve the client from Express: possible later; it would remove the proxy.

## Consequences

- The container starts as root for one `chown`.
- The host name `codesnippets-server` is part of the contract (`nginx.conf`, `ALLOWED_HOSTS`).
- TLS and user accounts are out of scope. Exposing the ports beyond loopback is unsupported.

## References

- [Dockerfile](../../Dockerfile)
- [docker/entrypoint.sh](../../docker/entrypoint.sh)
- [docker/nginx.conf](../../docker/nginx.conf)
