import type {
  BuildPreviewRequest,
  BuildPreviewResponse,
  CreateSnippetRequest,
  HealthResponse,
  ImportExportData,
  PaginatedResponse,
  Snippet,
  SnippetResponse,
  UpdateSnippetRequest,
} from '@codesnippets/shared';
import {
  isBuildPreviewResponse,
  isHealthResponse,
  isImportExportData,
  isNamedCollection,
  isPaginatedSnippetsResponse,
  isSnippetResponse,
} from '@codesnippets/shared';
import { ApiError } from './api-error';

/** A snippet plus the version tag that guards its next update. */
export type EditableSnippet = Snippet & { etag?: string };

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? '/api/v1';
const LIST_PAGE_SIZE = 100;

const isImportCountResponse = (value: unknown): value is { imported: number } =>
  typeof value === 'object' && value !== null && 'imported' in value && Number.isInteger(value.imported);

const requestWithHeaders = async <T>(
  path: string,
  init?: RequestInit,
  validator?: (value: unknown) => value is T,
): Promise<{ data: T; headers: Headers }> => {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
  });

  if (!response.ok) {
    const errorPayload = await response.json().catch(() => null) as { error?: { message?: string } } | null;
    throw new ApiError(errorPayload?.error?.message ?? `API request failed: ${response.status} ${response.statusText}`, response.status);
  }

  if (response.status === 204) {
    return { data: undefined as T, headers: response.headers };
  }

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw new Error(`API response for ${path} was not valid JSON`);
  }

  if (validator && !validator(payload)) {
    throw new Error(`API response for ${path} had an unexpected shape`);
  }

  return { data: payload as T, headers: response.headers };
};

const request = async <T>(path: string, init?: RequestInit, validator?: (value: unknown) => value is T): Promise<T> =>
  (await requestWithHeaders(path, init, validator)).data;

const requestSnippet = async (path: string, init?: RequestInit): Promise<EditableSnippet> => {
  const { data, headers } = await requestWithHeaders<SnippetResponse>(path, init, isSnippetResponse);
  return { ...data.data, etag: headers.get('etag') ?? undefined };
};

export type SnippetFilters = {
  archived?: boolean;
  favorite?: boolean;
  category?: string;
  tag?: string;
  sort?: 'updatedAt' | 'createdAt' | 'title';
  direction?: 'asc' | 'desc';
};

const toQueryString = (filters: SnippetFilters, page: number): string => {
  const params = new URLSearchParams();

  if (filters.archived !== undefined) params.set('archived', String(filters.archived));
  if (filters.favorite !== undefined) params.set('favorite', String(filters.favorite));
  if (filters.category) params.set('category', filters.category);
  if (filters.tag) params.append('tag', filters.tag);
  if (filters.sort) params.set('sort', filters.sort);
  if (filters.direction) params.set('direction', filters.direction);
  params.set('page', String(page));
  params.set('pageSize', String(LIST_PAGE_SIZE));

  return `?${params.toString()}`;
};

const getSnippetsPage = (filters: SnippetFilters, page: number) =>
  request<PaginatedResponse<Snippet>>(`/snippets${toQueryString(filters, page)}`, undefined, isPaginatedSnippetsResponse);

/** Loads every page: the library filters on the client, so a single page would hide snippets. */
export const getSnippets = async (filters: SnippetFilters = {}): Promise<PaginatedResponse<Snippet>> => {
  const first = await getSnippetsPage(filters, 1);
  const data = [...first.data];
  for (let page = 2; data.length < first.total; page += 1) {
    const next = await getSnippetsPage(filters, page);
    if (next.data.length === 0) break;
    data.push(...next.data);
  }
  return { ...first, data };
};

const snippetPath = (id: string): string => `/snippets/${encodeURIComponent(id)}`;

export const getSnippet = (id: string) => requestSnippet(snippetPath(id));

export const createSnippet = (data: CreateSnippetRequest) =>
  requestSnippet('/snippets', { method: 'POST', body: JSON.stringify(data) });

/** With an ETag the server rejects the update (412) if the snippet changed in the meantime. */
export const updateSnippet = (id: string, data: UpdateSnippetRequest, etag?: string) =>
  requestSnippet(snippetPath(id), {
    method: 'PATCH',
    body: JSON.stringify(data),
    headers: etag ? { 'If-Match': etag } : {},
  });

export const deleteSnippet = (id: string) => request<void>(snippetPath(id), { method: 'DELETE' });

export const duplicateSnippet = (id: string) => requestSnippet(`${snippetPath(id)}/duplicate`, { method: 'POST' });

export const archiveSnippet = (id: string) => requestSnippet(`${snippetPath(id)}/archive`, { method: 'POST' });

export const favoriteSnippet = (id: string) => requestSnippet(`${snippetPath(id)}/favorite`, { method: 'POST' });

export const getHealth = () => request<HealthResponse>('/health', undefined, isHealthResponse);

export const getTags = () =>
  request<{ data: Array<{ id: string; name: string }>; total: number }>('/tags', undefined, isNamedCollection);

export const getCategories = () =>
  request<{ data: Array<{ id: string; name: string }>; total: number }>('/categories', undefined, isNamedCollection);

export const importSnippets = (data: ImportExportData) =>
  request<{ imported: number }>('/import', {
    method: 'POST',
    body: JSON.stringify(data),
  }, isImportCountResponse);

export const exportSnippets = () => request<ImportExportData>('/export', undefined, isImportExportData);

export const buildPreview = (input: BuildPreviewRequest, signal?: AbortSignal) =>
  request<BuildPreviewResponse>('/run', {
    method: 'POST',
    body: JSON.stringify(input),
    signal,
  }, isBuildPreviewResponse);
