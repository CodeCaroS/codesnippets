# ADR 0013: Executable Specification

## Status

Accepted. Supersedes the decision in [ADR 0012](0012-verification-strategy.md) not to execute the specification.

## Date

2026-12-02

## Context

Half of the scenarios had to be checked by hand, and nothing proved that the other half matched the tests. Unit tests were green but noticed only about 60 percent of planted faults. The first executed run found an editor bar that covered the Save button.

## Decision

- Every scenario and example row runs with Playwright against the compiled server and the production client. Each case has its own server and in-memory database.
- Steps are few and concrete (send a request, choose a control, observe a value), so that scenarios state exact data.
- An independent reporter compares the number of passed cases with the number the feature files demand. Retries are disabled.
- Container scenarios build and start the real images.
- Scenarios that need only API steps also run in Vitest against the sources, with the same step code.
- Mutation testing judges the tests of shared contracts, server core and client logic. Below 96 percent it fails.
- Accessibility is checked with axe in both themes, including dialogs, menus and messages.
- CI runs check, specification and mutation as separate jobs.

## Alternatives Considered

- Manual checks with a checklist: rejected, because they prove nothing after the next change.
- Mapping scenario names to existing tests: rejected, because a matching name does not prove a matching assertion.
- Running browsers for every mutant: rejected, because it would take hours.
- Full coverage as the only goal: rejected, because executed lines need not be asserted.

## Consequences

- A change of behavior needs a change of the specification, and the reverse.
- Rendering components are judged by scenarios, not by mutation testing.
- Remaining surviving mutants are mostly equivalent: they change nothing that can be observed.
- The complete run needs Chromium and Docker and takes several minutes. The fast gate stays `npm run check`.
- Only Chromium is covered. CDN scripts are checked for version and hash format, not downloaded.

## References

- [e2e/playwright.config.ts](../../e2e/playwright.config.ts)
- [e2e/support/proof-reporter.ts](../../e2e/support/proof-reporter.ts)
- [e2e/api-spec.test.ts](../../e2e/api-spec.test.ts)
- [stryker.config.json](../../stryker.config.json)
