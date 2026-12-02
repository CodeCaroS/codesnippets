# ADR 0004: npm Workspaces and Shared Contracts

## Status

Accepted. Documented on 2026-12-02 from code and history; the alternatives were assessed then, not recorded at the time.

## Date

2026-07-09

## Context

Client and server exchange the same snippet, search and backup shapes. They are released together.

## Decision

- One repository with the npm workspaces `client`, `server` and `shared`.
- `shared` holds DTO types and dependency-free runtime guards. The client checks every API response with them.
- The server imports types only; request validation stays in Zod at the HTTP boundary.
- Consumers outside this repository keep their own copy of the contract. They never link to these sources.

## Alternatives Considered

- Separate repositories: rejected, because one change would need coordinated releases.
- Generate the client from OpenAPI: not needed for one client; possible later because of ADR 0009.
- Use Zod in `shared`: rejected, because it would ship a validation library to the browser for a few guards.

## Consequences

- A contract change fails type checks on both sides.
- Guards and Zod schemas describe the same shapes twice; tests on both sides keep them aligned.
- Personal OS must update its copy when the contract changes.

## References

- [shared/src/index.ts](../../shared/src/index.ts)
- [package.json](../../package.json)
