import { useState } from 'react';
import { Dialog } from '../../../shared/ui/Dialog';
import { Sparkles } from 'lucide-react';
import type { EditorState, SnippetTemplate } from '../domain/workspace-editor';

export const CreateTemplateDialog = ({
  editorState,
  onClose,
  onSave,
}: {
  editorState: EditorState;
  onClose: () => void;
  onSave: (template: SnippetTemplate) => void;
}) => {
  const [name, setName] = useState(editorState.title);
  const [category, setCategory] = useState(editorState.category || 'Custom');
  const [description, setDescription] = useState(editorState.description);
  const [tags, setTags] = useState(editorState.tags.join(', '));

  return (
    <Dialog label="Create Template" onClose={onClose}>
      <form
        className="reference-modal template-creator-modal"
        onSubmit={(event) => {
          event.preventDefault();
          const templateName = name.trim() || 'Custom Template';
          onSave({
            id: `custom-${crypto.randomUUID()}`,
            name: templateName,
            title: templateName,
            category: category.trim() || 'Custom',
            description: description.trim(),
            sourceUrl: editorState.sourceUrl,
            tags: tags
              .split(',')
              .map((tag) => tag.trim())
              .filter(Boolean),
            html: editorState.html,
            css: editorState.css,
            javascript: editorState.javascript,
          });
        }}
      >
        <div className="reference-modal__header">
          <div className="workspace-section-title">
            <Sparkles size={16} />
            <span>Create Template</span>
          </div>
          <button className="reference-button reference-button--quiet" onClick={onClose} type="button">
            Close
          </button>
        </div>
        <label>
          <span>Template Name</span>
          <input aria-label="Template Name" value={name} onChange={(event) => setName(event.target.value)} />
        </label>
        <label>
          <span>Category</span>
          <input value={category} onChange={(event) => setCategory(event.target.value)} />
        </label>
        <label>
          <span>Tags</span>
          <input value={tags} onChange={(event) => setTags(event.target.value)} />
        </label>
        <label>
          <span>Description</span>
          <textarea rows={3} value={description} onChange={(event) => setDescription(event.target.value)} />
        </label>
        <button className="reference-button reference-button--primary" type="submit">
          Save Template
        </button>
      </form>
    </Dialog>
  );
};
