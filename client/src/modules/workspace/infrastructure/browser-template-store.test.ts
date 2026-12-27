import { beforeEach, describe, expect, it, vi } from 'vitest';
import { addCustomTemplate, loadCustomTemplates, removeCustomTemplate, watchCustomTemplates } from './browser-template-store';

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
    templates.forEach((entry) => addCustomTemplate([], entry));
    expect(loadCustomTemplates()).toEqual(templates);
  });

  it('keeps what another tab stored in the meantime', () => {
    const [one, two, three] = ['1', '2', '3'].map((id) => ({ ...template, id }));
    store([one, two]);

    expect(addCustomTemplate([], three)).toEqual([one, two, three]);
    expect(removeCustomTemplate([], '1')).toEqual([two, three]);
    expect(loadCustomTemplates()).toEqual([two, three]);
  });

  it('works on the known list when the browser denies storage', () => {
    const denied = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('denied'); });
    const other = { ...template, id: 'template-2' };

    expect(addCustomTemplate([template], other)).toEqual([template, other]);
    expect(removeCustomTemplate([template, other], other.id)).toEqual([template]);
    denied.mockRestore();
  });

  it('keeps a template that did not fit into storage', () => {
    const [one, two, three] = ['1', '2', '3'].map((id) => ({ ...template, id }));
    store([one]);
    const full = vi.spyOn(Storage.prototype, 'setItem').mockImplementationOnce(() => { throw new Error('full'); });

    const known = addCustomTemplate([one], two);
    expect(known).toEqual([one, two]);
    expect(addCustomTemplate(known, three)).toEqual([one, two, three]);
    expect(loadCustomTemplates()).toEqual([one, two, three]);
    full.mockRestore();
  });

  it('reports changes of other tabs until it is stopped', () => {
    const onChange = vi.fn();
    const stop = watchCustomTemplates(onChange);
    store([template]);

    window.dispatchEvent(new StorageEvent('storage', { key: 'codesnippets:draft:a' }));
    expect(onChange).not.toHaveBeenCalled();
    window.dispatchEvent(new StorageEvent('storage', { key: 'codesnippets:custom-templates' }));
    expect(onChange).toHaveBeenCalledExactlyOnceWith([template]);
    stop();
    window.dispatchEvent(new StorageEvent('storage', { key: 'codesnippets:custom-templates' }));
    expect(onChange).toHaveBeenCalledTimes(1);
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
