# ADR 0006: SQLite Persistence

## Status

Accepted. Documented on 2026-12-02 from code and history; the alternatives were assessed then, not recorded at the time.

## Date

2026-07-09

## Context

The application is local and single-user, must work offline and must be easy to back up.

## Decision

- One SQLite file through better-sqlite3, with WAL and foreign keys.
- Every multi-statement write is one transaction, including backup import.
- Pagination, counting and sorting run in SQL; tags load in one query per page.
- Migrations are additive and repeatable at startup. There are no down migrations.
- Updated timestamps strictly increase, because ETags derive from them.

## Alternatives Considered

- A database server: rejected, because it adds an installation for one user.
- JSON files: rejected, because they lack transactions and queries.
- `node:sqlite`: reconsider later; better-sqlite3 13 removed the Node ABI coupling that motivated a change.

## Consequences

- The database is one file plus `-wal` and `-shm`; a file copy must include all three or use the export.
- Text search scans with `LIKE`; a large library would need full-text search.
- Only one server process should use a file.
- A destructive schema change needs a versioned migration mechanism first.

## References

- [server/src/infrastructure/database/migrations.ts](../../server/src/infrastructure/database/migrations.ts)
- [server/src/infrastructure/repositories/sqlite-snippet-repository.ts](../../server/src/infrastructure/repositories/sqlite-snippet-repository.ts)
