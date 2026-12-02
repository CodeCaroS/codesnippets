# ADR 0008: Editing Without Lost Updates

## Status

Accepted

## Date

2026-12-02

## Context

People and agents edit the same library. The client ignored ETags, replaced the editor content on every refetch, dropped text typed during a save and lost unsaved edits on navigation.

## Decision

- An editor session holds the base version, the draft and an optional conflict.
- Every save sends `If-Match`. On `412` the client loads the latest version and lets the user choose: load it or overwrite it.
- A newer server version replaces the draft only if nothing is unsaved. Favorite and archive toggles are merged silently.
- Text typed while a save runs stays in the draft.
- Unsaved drafts are stored per snippet in local storage and restored when it is opened again.
- A failed automatic save is retried only after the next edit.

## Alternatives Considered

- Automatic text merge: rejected, because a wrong merge of code is worse than a question.
- Locks: rejected, because agents may never release them.
- Warn before leaving the page: rejected, because restoring drafts needs no decision from the user.

## Consequences

- Edits of stored snippets are not discarded without a choice. A new snippet that was never saved has no stored draft.
- Drafts stay in the browser that created them. They are lost with its site data or when its storage quota is exceeded.
- Session rules are pure functions and tested without React.

## References

- [client/src/modules/workspace/domain/editor-session.ts](../../client/src/modules/workspace/domain/editor-session.ts)
- [client/src/modules/workspace/infrastructure/browser-draft-store.ts](../../client/src/modules/workspace/infrastructure/browser-draft-store.ts)
