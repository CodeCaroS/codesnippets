# Behavior Specification

English Gherkin describing the observable behavior of CodeSnippets.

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

## Tags

- `@automated`: an existing test asserts the core of the scenario.
- `@manual`: no automated test; check by hand.
- `@op-<operationId>`: covers an operation of the OpenAPI document. `npm test` fails if an operation has no scenario.

The scenarios are not executed (see [ADR 0012](../adr/0012-verification-strategy.md)). Coverage of API operations is checked mechanically; coverage of screens and operations is a reviewed inventory.
