# ADR 0007: One Workspace Client

## Status

Accepted

## Date

2026-12-02

## Context

The client had two editors and two backup pages with different behavior. Fixes had to be made twice. Personal OS links to `/snippets/:id`.

## Decision

- React, Vite and TanStack Query, organized in feature modules with `domain`, `presentation`, `infrastructure` and `ui` where needed.
- One workspace edits all snippets. The URL `/snippets/:id` selects the snippet and stays stable for external links.
- `/snippets/new` opens the create dialog; `/import-export` redirects to the settings page.
- Server state lives in TanStack Query, the edited draft in the editor session (ADR 0008), preferences and templates in local storage.
- Preferences must have an effect. Dark and light themes share one set of CSS variables.
- Native platform features come before dependencies (`dialog`, pointer capture, `datalist`).

## Alternatives Considered

- Keep both editors: rejected, because behavior diverged.
- Server rendering: rejected, because a local tool gains nothing from it.
- A component library: rejected, because it would replace the existing visual identity.

## Consequences

- Selection survives reload and can be shared as a link.
- The browser history contains visited snippets.
- Accessibility is part of the component contract: names, states, keyboard and contrast.

## References

- [client/src/app/router.tsx](../../client/src/app/router.tsx)
- [client/src/modules/workspace/ui/WorkspacePage.tsx](../../client/src/modules/workspace/ui/WorkspacePage.tsx)
- [client/src/index.css](../../client/src/index.css)
