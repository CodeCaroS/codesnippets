export type SnippetId = string;

export interface Snippet {
  id: SnippetId;
  title: string;
  description: string;
  sourceUrl: string;
  html: string;
  css: string;
  javascript: string;
  tags: string[];
  category: string;
  favorite: boolean;
  archived: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export type CreateSnippetCommand = {
  title: string;
  description?: string;
  sourceUrl?: string;
  html?: string;
  css?: string;
  javascript?: string;
  tags?: string[];
  category?: string;
};

export type UpdateSnippetCommand = {
  title?: string;
  description?: string;
  sourceUrl?: string;
  html?: string;
  css?: string;
  javascript?: string;
  tags?: string[];
  category?: string;
  favorite?: boolean;
  archived?: boolean;
};

export type SnippetSearchQuery = {
  text?: string;
  tags?: string[];
  category?: string;
  favorite?: boolean;
  archived?: boolean;
  sort?: 'updatedAt' | 'createdAt' | 'title';
  direction?: 'asc' | 'desc';
};

export type SnippetPageRequest = { limit: number; offset: number };
export type SnippetPage = { snippets: Snippet[]; total: number };

/** One order for write and read responses, so both carry the same ETag; the second comparison breaks ties. */
export const sortSnippetTags = (tags: string[]): string[] =>
  [...tags].sort((left, right) => left.localeCompare(right) || (left < right ? -1 : 1));

export const normalizeSnippetTags = (tags: string[]): string[] => {
  const normalized = tags
    .map((tag) => tag.trim())
    .filter(Boolean)
    .map((tag) => tag.toLowerCase());

  return sortSnippetTags(Array.from(new Set(normalized)));
};

export const applySnippetUpdate = (snippet: Snippet, command: UpdateSnippetCommand): Snippet => ({
  ...snippet,
  title: command.title ?? snippet.title,
  description: command.description ?? snippet.description,
  sourceUrl: command.sourceUrl?.trim() ?? snippet.sourceUrl,
  html: command.html ?? snippet.html,
  css: command.css ?? snippet.css,
  javascript: command.javascript ?? snippet.javascript,
  tags: command.tags ? normalizeSnippetTags(command.tags) : snippet.tags,
  category: command.category ?? snippet.category,
  favorite: command.favorite ?? snippet.favorite,
  archived: command.archived ?? snippet.archived,
  // Strictly increasing, so two updates within one millisecond never share an ETag.
  updatedAt: new Date(Math.max(Date.now(), snippet.updatedAt.getTime() + 1)),
});
