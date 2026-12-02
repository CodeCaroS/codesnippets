import type { Snippet } from '@codesnippets/shared';
import { Archive, Copy, Star, Trash2 } from 'lucide-react';

export const SnippetRailItem = ({
  isSelected,
  onArchive,
  onDelete,
  onDuplicate,
  onFavorite,
  onSelect,
  snippet,
}: {
  isSelected: boolean;
  onArchive: () => void;
  onDelete: () => void;
  onDuplicate: () => void;
  onFavorite: () => void;
  onSelect: () => void;
  snippet: Snippet;
}) => (
  <article className={isSelected ? 'snippet-rail-item snippet-rail-item--active' : 'snippet-rail-item'}>
    <button aria-current={isSelected ? 'true' : undefined} className="snippet-rail-item__main" onClick={onSelect} type="button">
      <span className="snippet-rail-item__title">{snippet.title}</span>
      <span className="snippet-rail-item__description">{snippet.description || 'No description yet.'}</span>
      <span className="snippet-rail-item__meta">
        <span>{snippet.category || 'Uncategorized'}</span>
        <span>{new Date(snippet.updatedAt).toLocaleDateString()}</span>
      </span>
      {snippet.tags.length > 0 ? (
        <span className="snippet-rail-item__tags">
          {snippet.tags.slice(0, 3).map((tag) => (
            <span key={tag}>#{tag}</span>
          ))}
        </span>
      ) : null}
    </button>
    <div className="snippet-rail-item__actions">
      <button aria-label={`Favorite ${snippet.title}`} aria-pressed={snippet.favorite} onClick={onFavorite} type="button">
        <Star fill={snippet.favorite ? 'currentColor' : 'none'} size={12} />
      </button>
      <button aria-label={`Duplicate ${snippet.title}`} onClick={onDuplicate} type="button">
        <Copy size={12} />
      </button>
      <button aria-label={`Archive ${snippet.title}`} aria-pressed={snippet.archived} onClick={onArchive} type="button">
        <Archive size={12} />
      </button>
      <button aria-label={`Delete ${snippet.title}`} onClick={onDelete} type="button">
        <Trash2 size={12} />
      </button>
    </div>
  </article>
);
