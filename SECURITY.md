# Security Policy

CodeSnippets runs untrusted snippet code in a sandboxed preview and exposes a local REST API. Reports about either boundary are welcome.

## Supported versions

Only the latest commit on `main` and the latest release receive fixes.

## Reporting a vulnerability

Please do not open a public issue.

1. Open [a private advisory](https://github.com/CodeCaroS/codesnippets/security/advisories/new).
2. Describe the affected route, component or configuration, the steps to reproduce and the impact.
3. Expect a first answer within 7 days.

## In scope

- Escaping the preview sandbox or its Content Security Policy
- Bypassing the `Host`, `Origin` or `Sec-Fetch-Site` checks (DNS rebinding, cross-site requests)
- Bypassing the API token, rate limit or body validation
- Imports that leave the database partly written or corrupted
- Vulnerable dependencies that are reachable at runtime

## Known limits (not vulnerabilities)

These are documented trade-offs, see [ADR 0003](docs/adr/0003-local-request-boundary-and-preview-policy.md):

- Snippets can send their own content to any `https:` address.
- An endless loop in a snippet can freeze the browser tab.
- A server without `CODESNIPPETS_API_TOKEN` trusts every peer on its container network.
- There is no TLS and there are no user accounts. Publish ports on loopback only.
