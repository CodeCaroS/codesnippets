import { createHash } from 'node:crypto';
import type { Snippet } from '../domain/snippet.js';

/** Covers the content too: an import can replace a snippet and keep its update timestamp (ADR 0014). */
export const createSnippetEtag = (snippet: Snippet): string => {
  const version = [
    snippet.id,
    snippet.updatedAt.toISOString(),
    snippet.title,
    snippet.description,
    snippet.sourceUrl,
    snippet.html,
    snippet.css,
    snippet.javascript,
    snippet.tags,
    snippet.category,
    snippet.favorite,
    snippet.archived,
    snippet.createdAt.toISOString(),
  ];
  return `"${createHash('sha256').update(JSON.stringify(version)).digest('base64url')}"`;
};
