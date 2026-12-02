# ADR 0012: Verification Strategy

## Status

Accepted. Its decision not to execute the specification is superseded by [ADR 0013](0013-executable-specification.md).

## Date

2026-12-02

## Context

Changes come from people, agents and Dependabot. Each must be judged by the same evidence.

## Decision

- `npm run check` is the gate: type checks, lint without warnings to ignore, all tests, production build. CI runs the same command.
- Domain rules are tested as pure functions, HTTP behavior through Supertest with in-memory SQLite, screens through Testing Library.
- Every fixed defect gets a regression test.
- The Gherkin specification describes behavior; it is not executed. Its scenarios carry the verification type as a tag.
- Container and browser behavior is checked by hand before a release.

## Alternatives Considered

- Execute Gherkin with Cucumber: rejected for now, because it would add a second test layer with the same assertions.
- End-to-end tests in CI: useful later for editing conflicts, dialogs and the sandbox.

## Consequences

- Specification and tests can drift where no mechanical check exists.
- The sandbox policy and container startup are not covered by CI.

## References

- [.github/workflows/check.yml](../../.github/workflows/check.yml)
- [docs/spec/README.md](../../docs/spec/README.md)
