# ADR 0015: Previews Cannot Navigate

## Status

Accepted. Extends [ADR 0003](0003-local-request-boundary-and-preview-policy.md).

## Date

2026-12-27

## Context

The policy inside the preview document limits what a snippet can load, but not where its own frame can go. No directive of that document does.

## Decision

- The application page sets `frame-src 'none'`. The browser then refuses every navigation of the preview frame; `srcdoc` itself is not a request and keeps working.
- The rule is a `<meta>` policy in `client/index.html`, so it holds in development, in the container and behind any other web server.

## Alternatives Considered

- A header in nginx only: rejected, because development and other servers would stay without it.

## Consequences

- Links in a snippet that open in the same frame do not work in the preview.
- The application itself cannot embed other pages.

## References

- [client/index.html](../../client/index.html)
- [docs/spec/security.feature](../spec/security.feature)
