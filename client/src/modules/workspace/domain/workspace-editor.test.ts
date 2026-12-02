import { describe, expect, it } from 'vitest';
import { emptyEditorState, toEditorState } from './workspace-editor';

const snippet = {
  id: 'a', title: 'A', description: 'D', sourceUrl: 'https://example.com', html: 'h', css: 'c', javascript: 'j', tags: ['t'],
  category: 'C', favorite: true, archived: true, createdAt: '2026-07-09T10:00:00.000Z', updatedAt: '2026-07-09T10:00:00.000Z',
};

describe('editor state', () => {
  it('contains exactly the editable fields', () => {
    expect(toEditorState(snippet)).toEqual({
      title: 'A', description: 'D', sourceUrl: 'https://example.com', html: 'h', css: 'c', javascript: 'j', tags: ['t'], category: 'C', favorite: true,
    });
  });

  it('tolerates snippets from before source URLs existed', () => {
    expect(toEditorState({ ...snippet, sourceUrl: undefined as unknown as string }).sourceUrl).toBe('');
  });

  it('starts with a small working example', () => {
    expect(emptyEditorState).toEqual({
      title: 'Untitled snippet',
      description: '',
      sourceUrl: '',
      html: '<div class="app">Hello CodeSnippets</div>',
      css: '.app { font-family: sans-serif; padding: 1rem; }',
      javascript: 'console.log("Ready")',
      tags: ['demo'],
      category: 'Examples',
      favorite: false,
    });
  });
});
