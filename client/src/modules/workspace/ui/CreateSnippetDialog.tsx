import { useState } from 'react';
import { Dialog } from '../../../shared/ui/Dialog';
import type { CreateSnippetRequest } from '@codesnippets/shared';
import { Plus } from 'lucide-react';
import { starterSnippet } from '../domain/snippet-templates';
import type { SnippetTemplate } from '../domain/workspace-editor';

export const CreateSnippetDialog = ({
  initialTemplateId,
  isPending,
  onClose,
  onCreate,
  templates,
}: {
  initialTemplateId?: string;
  isPending: boolean;
  onClose: () => void;
  onCreate: (payload: CreateSnippetRequest) => void;
  templates: SnippetTemplate[];
}) => {
  const initialTemplate = templates.find((template) => template.id === initialTemplateId);
  const initialPayload = initialTemplate ?? starterSnippet;
  const [selectedTemplateId, setSelectedTemplateId] = useState(initialTemplate?.id ?? '');
  const [title, setTitle] = useState(initialPayload.title ?? '');
  const [category, setCategory] = useState(initialPayload.category ?? 'Examples');
  const [description, setDescription] = useState(initialPayload.description ?? '');
  const [sourceUrl, setSourceUrl] = useState(initialPayload.sourceUrl ?? '');
  const [tags, setTags] = useState((initialPayload.tags ?? []).join(', '));
  const [html, setHtml] = useState(initialPayload.html ?? '');
  const [css, setCss] = useState(initialPayload.css ?? '');
  const [javascript, setJavascript] = useState(initialPayload.javascript ?? '');

  const applyTemplate = (template: SnippetTemplate | undefined) => {
    const payload = template ?? starterSnippet;
    setSelectedTemplateId(template?.id ?? '');
    setTitle(payload.title ?? '');
    setCategory(payload.category ?? 'Examples');
    setDescription(payload.description ?? '');
    setSourceUrl(payload.sourceUrl ?? '');
    setTags((payload.tags ?? []).join(', '));
    setHtml(payload.html ?? '');
    setCss(payload.css ?? '');
    setJavascript(payload.javascript ?? '');
  };

  return (
    <Dialog label="Create Snippet" onClose={onClose}>
      <form
        className="reference-modal"
        onSubmit={(event) => {
          event.preventDefault();
          onCreate({
            title: title.trim() || 'Untitled snippet',
            category: category.trim() || 'Examples',
            description,
            sourceUrl: sourceUrl.trim() || undefined,
            tags: tags
              .split(',')
              .map((tag) => tag.trim())
              .filter(Boolean),
            html,
            css,
            javascript,
          });
        }}
      >
        <div className="reference-modal__header">
          <div className="workspace-section-title">
            <Plus size={16} />
            <span>Create Snippet</span>
          </div>
          <button className="reference-button reference-button--quiet" onClick={onClose} type="button">
            Close
          </button>
        </div>
        <label>
          <span>Title</span>
          <input value={title} onChange={(event) => setTitle(event.target.value)} />
        </label>
        <div className="template-picker">
          <span>Use Template</span>
          <div className="template-picker__grid">
            <button className={!selectedTemplateId ? 'chip chip--active' : 'chip'} onClick={() => applyTemplate(undefined)} type="button">
              Blank
            </button>
            {templates.map((template) => (
              <button
                aria-label={template.name}
                className={selectedTemplateId === template.id ? 'chip chip--active' : 'chip'}
                key={template.id}
                onClick={() => applyTemplate(template)}
                type="button"
              >
                {template.name}
              </button>
            ))}
          </div>
        </div>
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
          <textarea rows={4} value={description} onChange={(event) => setDescription(event.target.value)} />
        </label>
        <button className="reference-button reference-button--primary" disabled={isPending} type="submit">
          {isPending ? 'Creating...' : 'Create Workspace Snippet'}
        </button>
      </form>
    </Dialog>
  );
};
