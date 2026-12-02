# CodeSnippets

Offline-first playground for HTML, CSS, and JavaScript snippets. CodeSnippets combines a local editor, a sandboxed preview, a searchable SQLite library, and a localhost REST API for scripts and Personal AI OS agents.

## Features

- CodeMirror editor for HTML, CSS, and JavaScript
- Sandboxed iframe preview with captured `console.log`, `console.warn`, and `console.error`
- Local snippet library with search, filters, tags, categories, favorites, archive, and duplicate actions
- JSON import/export for backups and portability
- Local REST API with input validation and OpenAPI endpoint
- Agent integration guide with ready-to-copy prompt and cURL example
- No cloud service or internet connection required at runtime

## Stack

- Frontend: React 19, Vite 8, TypeScript, CodeMirror 6, TanStack Query
- Backend: Node.js, Express 5, TypeScript, better-sqlite3
- Database: local SQLite file with WAL mode
- Shared contracts: TypeScript DTOs in `shared`
- Tests: Vitest, Testing Library, Supertest

## Requirements

- Node.js 22.22 or newer (Node.js 26 LTS recommended)
- npm 10 or newer

## Quick start

```bash
npm install
npm run dev
```

Open [http://localhost:5173](http://localhost:5173). The frontend talks to the backend at `http://127.0.0.1:3001`.

## Commands

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start frontend and backend together |
| `npm run build` | Build shared package, server, and client |
| `npm test` | Run server and client tests |
| `npm run check` | Run lint, all tests, and production build |
| `npm run audit` | Fail on known high or critical dependency vulnerabilities |

The backend also supports `npm run dev --workspace=server`, `npm run test --workspace=server`, and `npm run build --workspace=server`. The client provides the equivalent workspace commands.

## Configuration

The server binds to loopback by default and accepts these environment variables:

| Variable | Default | Purpose |
| --- | --- | --- |
| `PORT` | `3001` | Backend HTTP port |
| `DATABASE_PATH` | application default | SQLite database path |
| `HOST` | `127.0.0.1` | Bind address; only loopback unless `ALLOW_NON_LOOPBACK_HOST=true` permits `0.0.0.0` |
| `ALLOWED_HOSTS` | unset | Extra host names accepted in the `Host` header, comma-separated |
| `ALLOWED_ORIGINS` | `http://localhost:5173,http://127.0.0.1:5173` | Browser origins allowed to call the API, comma-separated |
| `VITE_API_PORT` | `3001` | Backend port used by the Vite development proxy |
| `CODESNIPPETS_API_TOKEN` | unset | Optional service bearer token; minimum 24 characters and server-side only |

Example:

```bash
DATABASE_PATH=./data/codesnippets.sqlite PORT=3001 npm run dev --workspace=server
```

## API

The API is local-only by default: `http://127.0.0.1:3001/api`. Versioned routes are also available under `http://127.0.0.1:3001/api/v1`; legacy routes remain compatible.

When `CODESNIPPETS_API_TOKEN` is configured, protected requests require `Authorization: Bearer <token>`. Health, capabilities, and docs remain public. Never place this token in browser JavaScript.

List query parameters and search bodies support `page` and `pageSize` (default `50`, maximum `100`) with stable sorting and total counts. Create requests may send an `Idempotency-Key` (8–128 safe characters); replaying the same payload within 24 hours and before a restart returns the original record, while reuse with another payload returns `409`. Responses include request/API-version and standard rate-limit headers; exhausted windows return typed `429 RATE_LIMITED` errors with `Retry-After`.

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `GET` | `/health` | Check server and database status |
| `GET` | `/capabilities` | Discover API version, features, and limits |
| `GET` | `/snippets` | List snippets with filters and sorting |
| `GET` | `/snippets/:id` | Read one snippet |
| `POST` | `/snippets` | Create a snippet |
| `PATCH` | `/snippets/:id` | Update code or metadata |
| `DELETE` | `/snippets/:id` | Delete a snippet |
| `POST` | `/snippets/:id/duplicate` | Duplicate a snippet |
| `POST` | `/snippets/:id/archive` | Toggle archive state |
| `POST` | `/snippets/:id/favorite` | Toggle favorite state |
| `GET` | `/tags` | List tags |
| `GET` | `/categories` | List categories |
| `POST` | `/search` | Run structured snippet search |
| `GET` | `/export` | Export snippet library as JSON |
| `POST` | `/import` | Import snippet library JSON atomically (up to 50 MB) |
| `POST` | `/run` | Build sandboxed preview document |
| `GET` | `/docs` | Return the OpenAPI specification |

All paths above are relative to `/api`, so the health endpoint is `/api/health`. The in-app **AI OS Integration Docs** page contains an agent prompt and cURL example.

Example request:

```bash
curl -X POST http://127.0.0.1:3001/api/snippets \
  -H "Content-Type: application/json" \
  -d '{"title":"Local Ping","category":"Tools","tags":["demo"],"html":"<main>Ping</main>","css":"main{color:teal}","javascript":"console.log(\"ready\")"}'
```

## Architecture

The backend uses ports-and-adapters boundaries:

```text
client  ->  REST API  ->  application use cases  ->  domain ports  ->  SQLite adapters
                         |
                         +-> sandbox preview builder
```

```text
client/src/
  app/                     Router, application shell, routing tests
  modules/
    workspace/             Main editor, library, templates, state hooks
    snippets/              API client and single-snippet editor
    runner/                Preview iframe and console
    settings/              Preferences and backups
    import-export/         JSON import/export page
    agent-guide/           In-app integration docs
  shared/                  Reusable UI and browser infrastructure

server/src/
  config/                  Environment parsing and bind policy
  domain/                  Snippet model and repository ports
  application/             Use cases, ports, application errors
  infrastructure/          SQLite, migrations, repositories, preview builder
  api/                     Routes, middleware, validation, serializers, OpenAPI
  test/                    Test doubles

shared/src/                DTOs, request types, runtime validators
docker/                    nginx configuration and server entrypoint
docs/adr/                  Architecture decision records
```

## Security boundaries

- User JavaScript executes only in a sandboxed iframe with `allow-scripts`.
- Previews carry a Content Security Policy that allows only `https:` resources and blocks frames and forms.
- The server is restricted to loopback by default.
- `Host`, `Origin` and `Sec-Fetch-Site` checks reject DNS rebinding and cross-site requests.
- Authentication runs before request bodies are parsed; API input is validated with Zod at the HTTP boundary.
- Helmet adds HTTP security headers.
- The server container runs as the unprivileged `node` user.
- Preview documents use a dedicated builder instead of executing code in the main application window.

Decisions and known limits: [ADR 0001](docs/adr/0001-preview-security-and-boundaries.md), [ADR 0002](docs/adr/0002-service-integration-contract.md), [ADR 0003](docs/adr/0003-local-request-boundary-and-preview-policy.md).

## Development quality gate

Before handing off changes, run:

```bash
npm run check
```

This runs TypeScript/lint checks, all server and client tests, and the production build.

## License

MIT
