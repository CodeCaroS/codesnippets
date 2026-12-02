import { describe, expect, it } from 'vitest';
import {
  isApiErrorResponse,
  isBuildPreviewResponse,
  isCodeSnippetsCapabilities,
  isHealthResponse,
  isImportExportData,
  isNamedCollection,
  isPaginatedSnippetsResponse,
  isPreviewConsoleMessage,
  isSearchSnippetsResponse,
  isSnippet,
  isSnippetResponse,
  parseImportExportData,
} from './index';

const date = '2026-07-09T10:00:00.000Z';
const snippet = {
  id: 'a', title: 'A', description: '', sourceUrl: '', html: '', css: '', javascript: '', tags: ['one'], category: '',
  favorite: false, archived: true, createdAt: date, updatedAt: date,
};
const page = { data: [snippet], total: 1, page: 1, pageSize: 50 };
const features = Object.fromEntries([
  'create', 'update', 'delete', 'duplicate', 'archive', 'favorite', 'search', 'preview', 'import', 'export', 'sharing', 'revisions', 'multiFile', 'aiMetadata',
].map((name) => [name, true]));

type Guard = (value: unknown) => boolean;
const guards: Array<[string, Guard, Record<string, unknown>, Record<string, unknown[]>]> = [
  ['isSnippet', isSnippet, snippet, {
    id: [1], title: [1], description: [1], sourceUrl: [1], html: [1], css: [1], javascript: [1], tags: ['one', [1], ['one', 1]], category: [1],
    favorite: ['no'], archived: ['no'], createdAt: ['yesterday', 1], updatedAt: ['yesterday', 1],
  }],
  ['isSnippetResponse', isSnippetResponse, { data: snippet }, { data: [{}, null] }],
  ['isPaginatedSnippetsResponse', isPaginatedSnippetsResponse, page, { data: [{}, [{}], [snippet, {}]], total: ['1', 1.5], page: ['1', 1.5], pageSize: ['1', 1.5] }],
  ['isSearchSnippetsResponse', isSearchSnippetsResponse, page, { data: [{}, [{}], [snippet, {}]], total: ['1', 1.5], page: ['1', 1.5], pageSize: ['1', 1.5] }],
  ['isHealthResponse', isHealthResponse, { status: 'ok', version: '1', database: 'connected', timestamp: date, apiVersion: '1' }, {
    status: ['bad'], version: [1], database: ['bad'], timestamp: ['now', 1], apiVersion: [1],
  }],
  ['isCodeSnippetsCapabilities', isCodeSnippetsCapabilities, { apiVersion: '1', features, previewRuntimes: ['html'], maxSnippetSize: 1, maxPreviewSize: 1 }, {
    apiVersion: [1], features: [null, 'x', { ...features, aiMetadata: 'yes' }, { ...features, create: undefined }], previewRuntimes: ['html', [1], ['html', 1]],
    maxSnippetSize: ['1'], maxPreviewSize: ['1'],
  }],
  ['isNamedCollection', isNamedCollection, { data: [{ id: 'a', name: 'A' }], total: 1 }, {
    data: [{}, [null], [{ id: 1, name: 'A' }], [{ id: 'a', name: 1 }], [{ id: 'a', name: 'A' }, {}]], total: ['1'],
  }],
  ['isBuildPreviewResponse', isBuildPreviewResponse, { document: '' }, { document: [1] }],
  ['isImportExportData', isImportExportData, { snippets: [snippet], exportedAt: date, version: '1' }, {
    snippets: [{}, [{}], [snippet, {}]], exportedAt: ['now', 1], version: ['', 1],
  }],
  ['isApiErrorResponse', isApiErrorResponse, { error: { code: 'A', message: 'B', requestId: 'C' } }, {
    error: [null, 'x', { code: 1, message: 'B' }, { code: 'A', message: 1 }, { code: 'A', message: 'B', requestId: 1 }],
  }],
  ['isPreviewConsoleMessage', isPreviewConsoleMessage, { source: 'codesnippets-preview', type: 'console', executionId: 'x', level: 'log', args: ['a'] }, {
    source: ['other'], type: ['other'], executionId: [1], level: ['debug', 1], args: ['a', [1], ['a', 1]],
  }],
];

describe.each(guards)('%s', (_name, guard, valid, invalid) => {
  it('accepts a valid value', () => {
    expect(guard(valid)).toBe(true);
  });

  it.each([null, undefined, 'text', 1, []])('rejects %j', (value) => {
    expect(guard(value)).toBe(false);
  });

  it.each(Object.entries(invalid).flatMap(([field, values]) => values.map((value) => [field, value] as const)))('rejects %s as %j', (field, value) => {
    expect(guard({ ...valid, [field]: value })).toBe(false);
  });

  it.each(Object.keys(invalid).filter((field) => field !== 'apiVersion' || 'features' in valid))('requires %s', (field) => {
    const { [field]: _removed, ...rest } = valid;
    expect(guard(rest)).toBe(false);
  });
});

describe('optional and alternative values', () => {
  it('accepts health without an API version and in every state', () => {
    for (const status of ['ok', 'degraded']) {
      for (const database of ['connected', 'disconnected']) expect(isHealthResponse({ status, database, version: '1', timestamp: date })).toBe(true);
    }
  });

  it('accepts errors without a request ID', () => {
    expect(isApiErrorResponse({ error: { code: 'A', message: 'B' } })).toBe(true);
  });

  it.each(['log', 'info', 'warn', 'error'])('accepts the console level %s', (level) => {
    expect(isPreviewConsoleMessage({ source: 'codesnippets-preview', type: 'console', executionId: 'x', level, args: [] })).toBe(true);
  });

  it.each(Object.keys(features))('requires the feature %s', (name) => {
    const incomplete = { ...features, [name]: 1 };
    expect(isCodeSnippetsCapabilities({ apiVersion: '1', features: incomplete, previewRuntimes: [], maxSnippetSize: 1, maxPreviewSize: 1 })).toBe(false);
  });

  it('parses valid backups and explains invalid ones', () => {
    const backup = { snippets: [], exportedAt: date, version: '1' };
    expect(parseImportExportData(backup)).toBe(backup);
    expect(() => parseImportExportData({})).toThrow('Invalid backup payload');
  });
});
