export interface Snippet {
  id: string;
  title: string;
  description: string;
  sourceUrl: string;
  html: string;
  css: string;
  javascript: string;
  tags: string[];
  category: string;
  favorite: boolean;
  archived: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CreateSnippetRequest {
  title: string;
  description?: string;
  sourceUrl?: string;
  html?: string;
  css?: string;
  javascript?: string;
  tags?: string[];
  category?: string;
  mutationContext?: MutationContext;
}

export interface UpdateSnippetRequest {
  title?: string;
  description?: string;
  sourceUrl?: string;
  html?: string;
  css?: string;
  javascript?: string;
  tags?: string[];
  category?: string;
  favorite?: boolean;
  archived?: boolean;
  mutationContext?: MutationContext;
}

export interface MutationContext {
  actorType: 'user' | 'agent' | 'system';
  actorId: string;
  actorName?: string;
  sourceApplication?: 'codesnippets' | 'personal-os';
  agentRunId?: string;
  threadId?: string;
  reason?: string;
}

export interface SnippetResponse {
  data: Snippet;
}

export interface SearchSnippetsRequest {
  text?: string;
  tags?: string[];
  category?: string;
  favorite?: boolean;
  archived?: boolean;
  sort?: 'updatedAt' | 'createdAt' | 'title';
  direction?: 'asc' | 'desc';
  page?: number;
  pageSize?: number;
}

export interface SearchSnippetsResponse {
  data: Snippet[];
  total: number;
  page: number;
  pageSize: number;
}

export interface ApiErrorResponse {
  error: {
    code: string;
    message: string;
    details?: Record<string, unknown>;
    requestId?: string;
  };
}

export interface PaginatedResponse<T> {
  data: T[];
  total: number;
  page: number;
  pageSize: number;
}

export interface ImportExportData {
  snippets: Snippet[];
  exportedAt: string;
  version: string;
}

export interface HealthResponse {
  status: 'ok' | 'degraded';
  version: string;
  database: 'connected' | 'disconnected';
  timestamp: string;
  apiVersion?: string;
}

export interface CodeSnippetsCapabilities {
  apiVersion: string;
  features: {
    create: boolean;
    update: boolean;
    delete: boolean;
    duplicate: boolean;
    archive: boolean;
    favorite: boolean;
    search: boolean;
    preview: boolean;
    import: boolean;
    export: boolean;
    sharing: boolean;
    revisions: boolean;
    multiFile: boolean;
    aiMetadata: boolean;
  };
  previewRuntimes: string[];
  maxSnippetSize: number;
  maxPreviewSize: number;
}

export interface Settings {
  theme: 'light' | 'dark' | 'system';
  autoSave: boolean;
  wordWrap: boolean;
  previewLayout: 'split' | 'stacked';
}

export interface Tag {
  id: string;
  name: string;
}

export interface Category {
  id: string;
  name: string;
}

export type PreviewConsoleLevel = 'log' | 'info' | 'warn' | 'error';

export interface PreviewConsoleMessage {
  source: 'codesnippets-preview';
  type: 'console';
  executionId: string;
  level: PreviewConsoleLevel;
  args: string[];
}

export interface BuildPreviewRequest {
  executionId: string;
  html: string;
  css: string;
  javascript: string;
}

export interface BuildPreviewResponse {
  document: string;
}

const previewConsoleLevels: readonly string[] = ['log', 'info', 'warn', 'error'];

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null;

export const isPreviewConsoleMessage = (value: unknown): value is PreviewConsoleMessage => {
  if (!isRecord(value)) {
    return false;
  }

  return value.source === 'codesnippets-preview'
    && value.type === 'console'
    && typeof value.executionId === 'string'
    && typeof value.level === 'string'
    && previewConsoleLevels.includes(value.level)
    && Array.isArray(value.args)
    && value.args.every((argument) => typeof argument === 'string');
};

const isStringArray = (value: unknown): value is string[] => Array.isArray(value) && value.every((item) => typeof item === 'string');

const isIsoDateString = (value: unknown): value is string =>
  typeof value === 'string' && !Number.isNaN(Date.parse(value));

export const isApiErrorResponse = (value: unknown): value is ApiErrorResponse =>
  isRecord(value)
  && isRecord(value.error)
  && typeof value.error.code === 'string'
  && typeof value.error.message === 'string'
  && (value.error.requestId === undefined || typeof value.error.requestId === 'string');

export const isSnippet = (value: unknown): value is Snippet => {
  if (!isRecord(value)) {
    return false;
  }

  return typeof value.id === 'string'
    && typeof value.title === 'string'
    && typeof value.description === 'string'
    && typeof value.sourceUrl === 'string'
    && typeof value.html === 'string'
    && typeof value.css === 'string'
    && typeof value.javascript === 'string'
    && isStringArray(value.tags)
    && typeof value.category === 'string'
    && typeof value.favorite === 'boolean'
    && typeof value.archived === 'boolean'
    && isIsoDateString(value.createdAt)
    && isIsoDateString(value.updatedAt);
};

export const isSnippetResponse = (value: unknown): value is SnippetResponse =>
  isRecord(value) && isSnippet(value.data);

export const isPaginatedSnippetsResponse = (value: unknown): value is PaginatedResponse<Snippet> =>
  isRecord(value)
  && Array.isArray(value.data)
  && value.data.every(isSnippet)
  && typeof value.total === 'number'
  && Number.isInteger(value.total)
  && typeof value.page === 'number'
  && Number.isInteger(value.page)
  && typeof value.pageSize === 'number'
  && Number.isInteger(value.pageSize);

export const isSearchSnippetsResponse = (value: unknown): value is SearchSnippetsResponse =>
  isRecord(value)
  && Array.isArray(value.data)
  && value.data.every(isSnippet)
  && typeof value.total === 'number'
  && Number.isInteger(value.total)
  && typeof value.page === 'number'
  && Number.isInteger(value.page)
  && typeof value.pageSize === 'number'
  && Number.isInteger(value.pageSize);

export const isHealthResponse = (value: unknown): value is HealthResponse =>
  isRecord(value)
  && (value.status === 'ok' || value.status === 'degraded')
  && typeof value.version === 'string'
  && (value.database === 'connected' || value.database === 'disconnected')
  && isIsoDateString(value.timestamp)
  && (value.apiVersion === undefined || typeof value.apiVersion === 'string');

export const isCodeSnippetsCapabilities = (value: unknown): value is CodeSnippetsCapabilities => {
  if (!isRecord(value) || !isRecord(value.features)) return false;
  const features = value.features;
  const featureNames: Array<keyof CodeSnippetsCapabilities['features']> = [
    'create', 'update', 'delete', 'duplicate', 'archive', 'favorite', 'search',
    'preview', 'import', 'export', 'sharing', 'revisions', 'multiFile', 'aiMetadata',
  ];
  return typeof value.apiVersion === 'string'
    && featureNames.every((name) => typeof features[name] === 'boolean')
    && Array.isArray(value.previewRuntimes)
    && value.previewRuntimes.every((runtime) => typeof runtime === 'string')
    && typeof value.maxSnippetSize === 'number'
    && typeof value.maxPreviewSize === 'number';
};

export const isNamedCollection = (value: unknown): value is { data: Array<{ id: string; name: string }>; total: number } =>
  isRecord(value)
  && Array.isArray(value.data)
  && value.data.every((item) => isRecord(item) && typeof item.id === 'string' && typeof item.name === 'string')
  && typeof value.total === 'number';

export const isBuildPreviewResponse = (value: unknown): value is BuildPreviewResponse =>
  isRecord(value) && typeof value.document === 'string';

export const isImportExportData = (value: unknown): value is ImportExportData => {
  if (!isRecord(value)) {
    return false;
  }

  return Array.isArray(value.snippets)
    && value.snippets.every(isSnippet)
    && isIsoDateString(value.exportedAt)
    && typeof value.version === 'string'
    && value.version.length > 0;
};

export const parseImportExportData = (value: unknown): ImportExportData => {
  if (!isImportExportData(value)) {
    throw new Error('Invalid backup payload');
  }

  return value;
};
