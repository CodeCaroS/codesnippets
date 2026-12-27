import type { SnippetTemplate } from '../domain/workspace-editor';
import { loadFromStorage, saveToStorage } from '../../../shared/infrastructure/browser-storage';

const customTemplatesKey = 'codesnippets:custom-templates';

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null;

const toSnippetTemplate = (value: unknown): SnippetTemplate | null => {
  if (!isRecord(value)
    || typeof value.id !== 'string'
    || typeof value.name !== 'string'
    || typeof value.title !== 'string'
    || typeof value.category !== 'string'
    || typeof value.description !== 'string'
    || typeof value.html !== 'string'
    || typeof value.css !== 'string'
    || typeof value.javascript !== 'string'
    || !Array.isArray(value.tags)
    || !value.tags.every((tag) => typeof tag === 'string')
    || (value.sourceUrl !== undefined && typeof value.sourceUrl !== 'string')) {
    return null;
  }

  const template = {
    id: value.id,
    name: value.name,
    title: value.title,
    category: value.category,
    description: value.description,
    tags: value.tags,
    html: value.html,
    css: value.css,
    javascript: value.javascript,
  };
  return typeof value.sourceUrl === 'string' ? { ...template, sourceUrl: value.sourceUrl } : template;
};

/** `fallback` is used when nothing can be read, for example because the browser denies storage. */
export const loadCustomTemplates = (fallback: SnippetTemplate[] = []): SnippetTemplate[] => {
  return loadFromStorage(customTemplatesKey, (value: unknown) => Array.isArray(value)
      ? value.flatMap((value) => {
          const template = toSnippetTemplate(value);
          return template ? [template] : [];
        })
      : [], fallback);
};

// After a failed save, only the known list has everything.
let isStored = true;

/** Another tab may have changed the list since `known` was read, so each change starts from the stored one. */
const changeCustomTemplates = (known: SnippetTemplate[], change: (stored: SnippetTemplate[]) => SnippetTemplate[]): SnippetTemplate[] => {
  const templates = change(isStored ? loadCustomTemplates(known) : known);
  isStored = saveToStorage(customTemplatesKey, templates);
  return templates;
};

export const addCustomTemplate = (known: SnippetTemplate[], template: SnippetTemplate): SnippetTemplate[] =>
  changeCustomTemplates(known, (stored) => [...stored, template]);

export const removeCustomTemplate = (known: SnippetTemplate[], id: string): SnippetTemplate[] =>
  changeCustomTemplates(known, (stored) => stored.filter((template) => template.id !== id));

/** Calls back with the new list when another tab changes it. */
export const watchCustomTemplates = (onChange: (templates: SnippetTemplate[]) => void): (() => void) => {
  const handleStorage = ({ key }: StorageEvent) => {
    if (key === customTemplatesKey) onChange(loadCustomTemplates());
  };
  window.addEventListener('storage', handleStorage);
  return () => window.removeEventListener('storage', handleStorage);
};
