import { useQuery } from '@tanstack/react-query';
import { getCategories, getSnippet, getSnippets, getTags } from '../../snippets/api/snippets-api';
import type { ViewFilter } from '../domain/library-list';

export const useWorkspaceLibraryData = ({ selectedId, viewFilter }: { selectedId: string; viewFilter: ViewFilter }) => {
  const snippetsQuery = useQuery({
    queryKey: ['snippets', viewFilter],
    queryFn: () => getSnippets({
      archived: viewFilter === 'archived',
      favorite: viewFilter === 'favorites' ? true : undefined,
      sort: 'updatedAt',
      direction: 'desc',
    }),
  });
  const categoriesQuery = useQuery({ queryKey: ['categories'], queryFn: getCategories });
  const tagsQuery = useQuery({ queryKey: ['tags'], queryFn: getTags });
  const snippetQuery = useQuery({
    queryKey: ['snippet', selectedId],
    queryFn: () => getSnippet(selectedId),
    enabled: Boolean(selectedId),
  });

  return { snippetsQuery, categoriesQuery, tagsQuery, snippetQuery };
};
