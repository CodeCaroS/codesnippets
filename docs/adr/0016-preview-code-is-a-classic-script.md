# ADR 0016: Preview Code Is a Classic Script

## Status

Accepted. Extends [ADR 0001](0001-preview-security-and-boundaries.md).

## Date

2026-12-27

## Context

The JavaScript tab ran inside a function at the end of the body, together with the code that captures the console. Functions of the tab were unknown in `onclick`, output and errors of scripts in the HTML tab were lost, and an unclosed comment in the HTML silently removed both.

## Decision

- The first script in the `<head>` captures the console before any user code runs. It also holds the JavaScript tab as data.
- A short script after the HTML starts the tab. If unclosed HTML swallows that script, the tab starts when the page is parsed, before `DOMContentLoaded`.
- The tab runs as an inserted classic `<script>`, as in a normal web page.
- Errors, maps, sets, big integers and elements are printed readably instead of as `{}`.

## Alternatives Considered

- Copy declared functions to `window`: rejected, because it needs a parser and still differs from a normal page.
- Document the limits: rejected, because copied snippets mostly use `onclick`.

## Consequences

- The tab shares its global scope with the HTML. A top-level `return`, or a constant named like a fixed window property (`const top`), is an error, as in a normal page.

## References

- [server/src/infrastructure/preview/preview-builder.ts](../../server/src/infrastructure/preview/preview-builder.ts)
- [docs/spec/preview-and-console.feature](../spec/preview-and-console.feature)
