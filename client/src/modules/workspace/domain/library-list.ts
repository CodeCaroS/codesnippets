import type { PaginatedResponse, Snippet } from '@codesnippets/shared';

export const viewFilters = ['all', 'favorites', 'archived'] as const;
export type ViewFilter = (typeof viewFilters)[number];

const isInView = (snippet: Snippet, view: ViewFilter): boolean =>
  snippet.archived === (view === 'archived') && (view !== 'favorites' || snippet.favorite);

/** The loaded list as the server would return it after `snippet` changed: newest first, only what belongs to the view. */
export const placeInList = (list: PaginatedResponse<Snippet>, snippet: Snippet, view: ViewFilter): PaginatedResponse<Snippet> => {
  const others = list.data.filter(({ id }) => id !== snippet.id);
  const position = others.findIndex(({ updatedAt }) => updatedAt <= snippet.updatedAt);
  const index = position < 0 ? others.length : position;
  const data = isInView(snippet, view) ? [...others.slice(0, index), snippet, ...others.slice(index)] : others;
  return { ...list, data, total: list.total + data.length - list.data.length };
};
