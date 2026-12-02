# Behavior Specification

English Gherkin describing the observable behavior of CodeSnippets. Every scenario is executed.

| File | Scope |
| --- | --- |
| [library.feature](library.feature) | Listing, searching, filtering and organizing |
| [editing.feature](editing.feature) | Editing, saving, drafts and conflicts |
| [creation-and-templates.feature](creation-and-templates.feature) | Create dialog and templates |
| [preview-and-console.feature](preview-and-console.feature) | Preview, viewports and console |
| [settings-and-backup.feature](settings-and-backup.feature) | Preferences, status and backups |
| [navigation-and-accessibility.feature](navigation-and-accessibility.feature) | Pages, keyboard, small screens |
| [api-snippets.feature](api-snippets.feature) | Snippet routes |
| [api-library.feature](api-library.feature) | Search, tags, categories, backup, preview routes |
| [api-service.feature](api-service.feature) | Health, capabilities, documentation, errors |
| [security.feature](security.feature) | Trust boundaries |
| [operations.feature](operations.feature) | Configuration, storage and containers |

## Execution

`npm run spec` builds the application and runs every scenario and every example row. Each one gets its own server, database and browser page. Scenarios tagged `@docker` build and start the real containers.

- A step without a definition stops the run.
- A reporter counts the cases in these files independently. A skipped, filtered, retried or failed case fails the run.
- `npm test` also runs all scenarios that use only API steps, directly against the server sources.
- `npm run test:mutation` plants faults in the code and fails if too many stay unnoticed.
- `@op-<operationId>` links a scenario to an OpenAPI operation; an operation without a scenario fails `npm test`.

Run a part while developing: `SPEC_PARTIAL=true npx playwright test --grep "Discard edits"` in `e2e` after `npx bddgen`.

See [ADR 0013](../adr/0013-executable-specification.md).
