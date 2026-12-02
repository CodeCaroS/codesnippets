import type { Dispatch, SetStateAction } from 'react';
import type { EditorState } from '../domain/workspace-editor';

export const MetadataEditor = ({
  editorState,
  setEditorState,
}: {
  editorState: EditorState;
  setEditorState: Dispatch<SetStateAction<EditorState>>;
}) => (
  <div className="metadata-editor metadata-editor--compact">
    <label>
      <span>Snippet Title</span>
      <input value={editorState.title} onChange={(event) => setEditorState((current) => ({ ...current, title: event.target.value }))} />
    </label>
    <label>
      <span>Category Folder</span>
      <input
        value={editorState.category}
        onChange={(event) => setEditorState((current) => ({ ...current, category: event.target.value }))}
      />
    </label>
    <label>
      <span>Tags (comma separated)</span>
      <input
        value={editorState.tags.join(', ')}
        onChange={(event) =>
          setEditorState((current) => ({
            ...current,
            tags: event.target.value
              .split(',')
              .map((tag) => tag.trim())
              .filter(Boolean),
          }))
        }
      />
    </label>
    <label>
      <span>Project Description / Agent Prompt Context</span>
      <textarea
        rows={5}
        value={editorState.description}
        onChange={(event) => setEditorState((current) => ({ ...current, description: event.target.value }))}
      />
    </label>
    <label>
      <span>Source / Inspiration URL</span>
      <input
        type="url"
        value={editorState.sourceUrl}
        onChange={(event) => setEditorState((current) => ({ ...current, sourceUrl: event.target.value }))}
      />
    </label>
    <label className="metadata-editor__checkbox">
      <input
        checked={editorState.favorite}
        onChange={(event) => setEditorState((current) => ({ ...current, favorite: event.target.checked }))}
        type="checkbox"
      />
      <span>Favorite</span>
    </label>
  </div>
);
