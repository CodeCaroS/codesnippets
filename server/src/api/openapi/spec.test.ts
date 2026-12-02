import { readdirSync, readFileSync } from 'node:fs';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../server.js';
import { openApiSpec } from './spec.js';

const operations = Object.entries(openApiSpec.paths).flatMap(([path, methods]) =>
  Object.keys(methods).map((method) => [method, path] as const));

describe('OpenAPI document', () => {
  it.each(operations)('documents an existing route: %s %s', async (method, path) => {
    const url = `/api/v1${path.replace('{id}', 'missing')}`;
    const response = await request(createApp({ databasePath: ':memory:' }))[method as 'get' | 'post' | 'patch' | 'delete'](url);

    expect(response.body.error?.message).not.toBe('Route not found');
  });

  it('has a Gherkin scenario for every operation and no scenario for an unknown one', () => {
    const folder = new URL('../../../../docs/spec/', import.meta.url);
    const features = readdirSync(folder).filter((name) => name.endsWith('.feature'))
      .map((name) => readFileSync(new URL(name, folder), 'utf8')).join('\n');
    const tagged = new Set([...features.matchAll(/@op-(\w+)/g)].map((match) => match[1]));
    const documented = new Set([...JSON.stringify(openApiSpec.paths).matchAll(/"operationId":"(\w+)"/g)].map((match) => match[1]));

    expect([...tagged].sort()).toEqual([...documented].sort());
  });

  it('resolves every schema reference', () => {
    const names = [...JSON.stringify(openApiSpec).matchAll(/#\/components\/schemas\/(\w+)/g)].map((match) => match[1]);

    expect(names.length).toBeGreaterThan(0);
    for (const name of names) expect(openApiSpec.components.schemas).toHaveProperty(name ?? '');
  });

  it('publishes the limits that requests are validated against', () => {
    expect(openApiSpec.components.schemas.CreateSnippet).toMatchObject({
      required: ['title'],
      properties: { title: { minLength: 1, maxLength: 500 }, tags: { maxItems: 100 } },
    });
    expect(openApiSpec.paths['/snippets'].get.parameters).toContainEqual(
      expect.objectContaining({ name: 'pageSize', schema: expect.objectContaining({ maximum: 100, default: 50 }) }),
    );
  });
});
