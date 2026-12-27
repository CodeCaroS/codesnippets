# ADR 0014: Version Tags Cover the Content

## Status

Accepted. Replaces the ETag rule of [ADR 0002](0002-service-integration-contract.md) and extends [ADR 0008](0008-editing-without-lost-updates.md).

## Date

2026-12-27

## Context

ETags were derived from the ID and the update timestamp. That is only unique as long as every write raises the timestamp. An import takes the timestamp from the file, so a corrected backup with unchanged dates replaced content under the same ETag. The next save with the old tag succeeded and destroyed the correction without a word.

## Decision

- The ETag is a hash of all stored fields of the snippet, content included.
- The editor treats a server version with the same timestamp but another ETag as a new version. An older timestamp is still ignored as a late response.

## Alternatives Considered

- A revision column raised by every write: rejected for now, because it needs a migration and says nothing the content does not say.
- Give imported snippets a new timestamp: rejected, because restoring a backup should restore its dates.

## Consequences

- Clients must keep treating the ETag as opaque. Tags stored before this change do not match; the client gets a `412` once and reads the snippet again.
- Each response hashes the whole snippet, at most about 1 MB for one snippet.

## References

- [server/src/api/etag.ts](../../server/src/api/etag.ts)
- [client/src/modules/workspace/domain/editor-session.ts](../../client/src/modules/workspace/domain/editor-session.ts)
