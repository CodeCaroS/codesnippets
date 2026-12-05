# CodeSnippets

[![Check](https://github.com/CodeCaroS/codesnippets/actions/workflows/check.yml/badge.svg)](https://github.com/CodeCaroS/codesnippets/actions/workflows/check.yml)
[![Release](https://img.shields.io/github/v/release/CodeCaroS/codesnippets?sort=semver)](https://github.com/CodeCaroS/codesnippets/releases)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
![Node.js >= 22.22](https://img.shields.io/badge/node-%3E%3D22.22-339933?logo=node.js&logoColor=white)
![Mutation score >= 96%](https://img.shields.io/badge/mutation%20score-%E2%89%A596%25-brightgreen)

A local playground and library for HTML, CSS and JavaScript snippets. Edit code, see it run in a sandbox, find it again, and let scripts or agents use the same library through a REST API. No account and no cloud service.

![Workspace with snippet library, code editor, sandboxed preview and console](docs/assets/workspace.png)

## What it does

- **Edit and run:** HTML, CSS and JavaScript with live preview, device sizes, full screen and captured console output.
- **Keep your work:** unsaved edits survive reloads. If someone else changed a snippet, you choose which version to keep.
- **Find things:** search, categories, tags, favorites and archive.
- **Reuse:** built-in and custom templates, duplicates, stable links (`/snippets/:id`).
- **Back up:** download the library as JSON and restore it in one step.
- **Automate:** versioned REST API with OpenAPI, optimistic locking and idempotent creates.

The application runs offline. Templates and snippets that load scripts from a CDN need a connection.

## Quick start

Requires Node.js 22.22 or newer (26 LTS recommended).

```bash
npm ci
npm run dev
```

Open [http://localhost:5173](http://localhost:5173).

Or with Docker, no Node.js needed:

```bash
docker compose up --build
```

| Shortcut | Action |
| --- | --- |
| `Ctrl`/`Cmd` + `S` | Save |
| `Ctrl`/`Cmd` + `Enter` | Run preview |
| `Esc` | Close dialog or menu |

## Commands

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start client and server with reload |
| `npm test` | Run all fast tests, including the API specification |
| `npm run check` | Build, lint and tests with coverage limits; run this before every commit |
| `npm run spec` | Execute every Gherkin scenario against the built application (Chromium and Docker required) |
| `npm run test:mutation` | Plant faults and fail if too many stay unnoticed |
| `npm run verify` | All of the above and the audit |
| `npm run audit` | Fail on high or critical dependency vulnerabilities |
| `npm run build` | Build all packages |

## Configuration

| Variable | Default | Purpose |
| --- | --- | --- |
| `PORT` | `3001` | API port |
| `HOST` | `127.0.0.1` | Bind address; only loopback unless `ALLOW_NON_LOOPBACK_HOST=true` permits `0.0.0.0` |
| `DATABASE_PATH` | `server/data/codesnippets.db` below the working directory | SQLite file; `/data/codesnippets.sqlite` in the container |
| `CODESNIPPETS_API_TOKEN` | unset | Bearer token for data routes, at least 24 characters, server-side only |
| `ALLOWED_HOSTS` | unset | Extra accepted `Host` names, comma-separated |
| `ALLOWED_ORIGINS` | `http://localhost:5173,http://127.0.0.1:5173` | Browser origins that may call the API |
| `VITE_API_PORT` | `3001` | API port used by the development proxy |

`npm run dev` starts the server inside `server/`, so the default database is `server/server/data/codesnippets.db`. Set `DATABASE_PATH` to choose another place.

## Docker

The Dockerfile has the targets `server` and `client`; [`compose.yaml`](compose.yaml) starts both. The client expects the API under the host name `codesnippets-server`.

```bash
docker compose up --build   # http://localhost:5173
```

Every release also publishes ready-made images:

```text
ghcr.io/codecaros/codesnippets-server:<version>
ghcr.io/codecaros/codesnippets-client:<version>
```

Data lives in the `codesnippets-data` volume. `CODESNIPPETS_API_TOKEN` protects the API from other containers, but the bundled browser client works only without a token. Publish ports on loopback only. There is no TLS and there are no user accounts.

## API

Base URL: `http://127.0.0.1:3001/api/v1`. The complete contract is served at `/api/v1/docs` (OpenAPI 3.1). Unversioned `/api` routes remain available for existing scripts.

```bash
curl -X POST http://127.0.0.1:3001/api/v1/snippets \
  -H "Content-Type: application/json" \
  -H "Idempotency-Key: ping-monitor-1" \
  -d '{"title":"Local Ping","tags":["demo"],"html":"<main>Ping</main>"}'
```

| Area | Routes |
| --- | --- |
| Snippets | `GET/POST /snippets`, `GET/PATCH/DELETE /snippets/:id`, `POST /snippets/:id/{duplicate,archive,favorite}` |
| Library | `POST /search`, `GET /tags`, `GET /categories` |
| Backup | `GET /export`, `POST /import` (atomic, up to 50 MB) |
| Preview | `POST /run` |
| Service | `GET /health`, `GET /capabilities`, `GET /docs` (public, no token) |

Safe updates: read a snippet, send its `ETag` as `If-Match`, and on `412` read it again before retrying. Lists return up to 100 items per page. The limit is 120 requests per minute and client; `429` carries `Retry-After`.

## Security model

- Snippet code is untrusted. It runs in an iframe with an opaque origin and its own Content Security Policy: `https:` resources only, no frames, forms or base changes.
- Binding to loopback is not enough: `Host`, `Origin` and `Sec-Fetch-Site` checks reject DNS rebinding and cross-site requests.
- Requests pass guard, rate limit and authentication before their body is parsed and validated.
- Backups and source URLs are validated; imports are all or nothing.

Known limits: snippets can send their own content to any `https:` address, an endless loop can freeze the tab, and a tokenless server trusts every peer on its container network. Details: [ADR 0003](docs/adr/0003-local-request-boundary-and-preview-policy.md).

## Architecture

```text
browser client -> REST API -> use cases -> domain ports -> SQLite
                                  |
                                  +-> sandboxed preview document
```

```text
client/src/app/            Router, application shell, error pages
client/src/modules/        workspace, snippets (API client), runner, settings, agent-guide
client/src/shared/         Reusable UI and browser infrastructure
server/src/config/         Environment and bind policy
server/src/domain/         Snippet model and ports
server/src/application/    Use cases
server/src/infrastructure/ SQLite, preview builder
server/src/api/            Routes, middleware, schemas, OpenAPI
shared/src/                Contracts and runtime guards
docker/                    nginx configuration, server entrypoint
docs/adr/                  Decisions and their reasons
docs/spec/                 Behavior in Gherkin, executed by e2e/
e2e/                       Steps and runners for the specification
```

- [Architecture decisions](docs/adr/README.md)
- [Behavior specification](docs/spec/README.md)

## How it is proven

1. Every scenario in `docs/spec` runs against the real server, client and containers. A missing, skipped or failed case fails the build.
2. API scenarios also run in the fast tests.
3. Mutation testing checks that the tests notice faults (limit: 96 percent).
4. axe finds accessibility violations in both themes.

Browser coverage is Chromium only. Install it once with `npx playwright install chromium`.

## Contributing

Specify first, then prove it: see [CONTRIBUTING.md](CONTRIBUTING.md). Report vulnerabilities privately as described in [SECURITY.md](SECURITY.md).

## Releases

Push a tag like `v0.2.0`. The [release workflow](.github/workflows/release.yml) runs the checks, publishes both container images and creates a GitHub release with generated notes.

## License

[MIT](LICENSE)
