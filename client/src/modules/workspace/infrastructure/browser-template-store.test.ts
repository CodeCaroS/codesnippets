import { beforeEach, describe, expect, it } from 'vitest';
import { loadCustomTemplates, saveCustomTemplates } from './browser-template-store';

const template = {
  id: 'template-1', name: 'Valid', title: 'Valid', category: 'Examples', description: '', tags: ['demo'],
  html: '<main />', css: '', javascript: '',
};
const store = (value: unknown) => window.localStorage.setItem('codesnippets:custom-templates', JSON.stringify(value));

describe('browser template store', () => {
  beforeEach(() => window.localStorage.clear());

  it('starts empty', () => {
    expect(loadCustomTemplates()).toEqual([]);
  });

  it('restores saved templates with and without a source', () => {
    const templates = [template, { ...template, id: 'template-2', sourceUrl: 'https://example.com' }];
    saveCustomTemplates(templates);
    expect(loadCustomTemplates()).toEqual(templates);
  });

  it('drops unknown fields', () => {
    store([{ ...template, extra: true }]);
    expect(loadCustomTemplates()).toEqual([template]);
  });

  it.each([null, 'text', {}, { 0: template }])('ignores stored data that is no list: %j', (value) => {
    store(value);
    expect(loadCustomTemplates()).toEqual([]);
  });

  it.each([null, 'text', 1])('ignores the entry %j', (entry) => {
    store([entry, template]);
    expect(loadCustomTemplates()).toEqual([template]);
  });

  it.each(['id', 'name', 'title', 'category', 'description', 'html', 'css', 'javascript', 'sourceUrl'])('ignores an entry with a wrong %s', (field) => {
    store([{ ...template, [field]: 1 }]);
    expect(loadCustomTemplates()).toEqual([]);
  });

  it.each([undefined, 'demo', ['demo', 1]])('ignores an entry with the tags %j', (tags) => {
    store([{ ...template, tags }]);
    expect(loadCustomTemplates()).toEqual([]);
  });
});
