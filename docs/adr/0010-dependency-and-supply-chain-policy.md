# ADR 0010: Dependency and Supply Chain Policy

## Status

Accepted

## Date

2026-12-02

## Context

A five-month pause left 26 known vulnerabilities and a server that did not start on current Node.js.

## Decision

- Node.js 26 LTS is the reference; 22.22 is the minimum.
- The lockfile is authoritative (`npm ci`). `npm run audit` fails on high or critical findings.
- Install scripts are disabled in `.npmrc`; no dependency needs them.
- Dependabot proposes weekly updates. npm updates wait seven days; minor and patch updates are grouped.
- GitHub Actions are pinned to commit hashes with read-only permissions.
- TypeScript stays below 6.1 until typescript-eslint supports newer versions.
- CDN scripts in templates use exact versions and Subresource Integrity.

## Alternatives Considered

- Automatic merging: rejected, because major updates need a decision.
- Pin every direct dependency exactly: not needed while the lockfile is enforced.

## Consequences

- A dependency that needs an install script will fail visibly and must be approved.
- Updates cost a weekly review.
- The TypeScript exception must be removed by hand.

## References

- [.npmrc](../../.npmrc)
- [.github/dependabot.yml](../../.github/dependabot.yml)
- [.github/workflows/check.yml](../../.github/workflows/check.yml)
