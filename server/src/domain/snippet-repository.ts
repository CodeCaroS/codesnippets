import { Snippet, SnippetId, SnippetPage, SnippetPageRequest, UpdateSnippetCommand, SnippetSearchQuery } from './snippet.js';

export type SnippetUpdateResult =
  | { status: 'updated'; snippet: Snippet }
  | { status: 'not-found' }
  | { status: 'conflict'; snippet: Snippet };

export interface SnippetRepository {
  findById(id: SnippetId): Promise<Snippet | null>;
  findAll(query?: SnippetSearchQuery): Promise<Snippet[]>;
  findPage(query: SnippetSearchQuery, page: SnippetPageRequest): Promise<SnippetPage>;
  save(snippet: Snippet): Promise<void>;
  /** Saves every snippet or none. */
  saveMany(snippets: Snippet[]): Promise<void>;
  update(id: SnippetId, command: UpdateSnippetCommand, expectedUpdatedAt?: string): Promise<SnippetUpdateResult>;
  delete(id: SnippetId): Promise<boolean>;
}
