import { Snippet, SnippetId, UpdateSnippetCommand, SnippetSearchQuery } from './snippet.js';

export type SnippetUpdateResult =
  | { status: 'updated'; snippet: Snippet }
  | { status: 'not-found' }
  | { status: 'conflict'; snippet: Snippet };

export interface SnippetRepository {
  findById(id: SnippetId): Promise<Snippet | null>;
  findAll(query?: SnippetSearchQuery): Promise<Snippet[]>;
  save(snippet: Snippet): Promise<void>;
  update(id: SnippetId, command: UpdateSnippetCommand, expectedUpdatedAt?: string): Promise<SnippetUpdateResult>;
  delete(id: SnippetId): Promise<boolean>;
}
