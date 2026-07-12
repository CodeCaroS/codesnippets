import { createHash } from 'node:crypto';
import type { Snippet } from '../domain/snippet.js';

export const createSnippetEtag = (snippet: Pick<Snippet, 'id' | 'updatedAt'>): string => {
  const digest = createHash('sha256').update(`${snippet.id}:${snippet.updatedAt.toISOString()}`).digest('base64url');
  return `"${digest}"`;
};
