import { randomUUID } from 'node:crypto';
import type { World } from './world-core';

type Table = { hashes(): Array<Record<string, string>>; rowsHash(): Record<string, string> };

const parse = (value: string): unknown => {
  try {
    return JSON.parse(value);
  } catch {
    return value;
  }
};

const field = (body: unknown, path: string): unknown =>
  path.split('.').reduce<any>((value, key) => value?.[key], body);

/** "text*600" stands for 600 repetitions, so limits stay readable. */
const expand = (value: string): string => {
  const [, text, count] = /^(.+)\*(\d+)$/.exec(value) ?? [];
  return text && count ? text.repeat(Number(count)) : value;
};

const send = async (world: World, method: string, path: string, body?: string) => {
  world.response = await world.call(method, world.fill(path), body === undefined ? undefined : world.fill(body), world.headers);
  world.headers = {};
  world.remember(world.response);
};

type StepBody = (fixtures: { world: World }, ...args: any[]) => unknown;
type Register = (pattern: string, body: StepBody) => unknown;
type Framework = { Given: Register; When: Register; Then: Register; expect: typeof import('vitest')['expect'] };

/** Steps shared by the browser run (Playwright) and the source run (Vitest). */
export const registerApiSteps = ({ Given, When, Then, expect }: Framework): void => {
  Given('the API is running', async ({ world }) => world.start());

  Given('the API is running with the token {string}', async ({ world }, token: string) => {
    world.options.apiToken = token;
    await world.start();
  });

  Given('the API also accepts the host {string}', async ({ world }, host: string) => {
    world.options.allowedHosts = [host];
    await world.start();
  });

  Given('the API accepts the origin {string}', async ({ world }, origin: string) => {
    world.options.allowedOrigins = [origin];
    await world.start();
  });

  Given('the API allows {int} requests per {int} ms', async ({ world }, max: number, windowMs: number) => {
    world.options.rateLimit = { max, windowMs };
    await world.start();
  });

  Given('the API uses its default rate limit', async ({ world }) => {
    world.options.rateLimit = undefined;
    await world.start();
  });

  Given('the database is unavailable', async ({ world }) => {
    await world.start();
    world.database.close();
  });

  Given('a snippet {string}', async ({ world }, title: string) => {
    await world.create({ title });
  });

  Given('a snippet {string} with:', async ({ world }, title: string, table: Table) => {
    const fields = Object.fromEntries(Object.entries(table.rowsHash()).map(([key, value]) => [key, parse(world.fill(value))]));
    const { favorite, archived, ...rest } = fields;
    const snippet = await world.create({ title, ...rest });
    if (favorite !== undefined || archived !== undefined) {
      world.remember(await world.call('PATCH', `/snippets/${snippet.id}`, JSON.stringify({ favorite, archived })));
    }
  });

  Given('these snippets:', async ({ world }, table: Table) => {
    for (const { title, category, tags } of table.hashes()) {
      await world.create({ title, category, tags: (tags ?? '').split(',').map((tag) => tag.trim()).filter(Boolean) });
    }
  });

  Given('{int} snippets exist', async ({ world }, count: number) => {
    for (let index = 1; index <= count; index += 1) await world.create({ title: `Snippet ${index}` });
  });

  Given('the next request has the header {string} with {string}', async ({ world }, name: string, value: string) => {
    world.headers[name] = world.fill(value);
  });

  Given('the variable {string} is the response field {string}', async ({ world }, name: string, path: string) => {
    world.variables.set(name, String(field(world.response.body, path)));
  });

  When('I send {string} {string}', async ({ world }, method: string, path: string) => send(world, method, path));

  When('I send {string} {string} with:', async ({ world }, method: string, path: string, body: string) => send(world, method, path, body));

  When('I create a snippet whose {string} is {string}', async ({ world }, name: string, value: string) => {
    const parsed = value.startsWith('[')
      ? (parse(value) as string[]).flatMap((item) => [expand(item)])
      : expand(value);
    await send(world, 'POST', '/snippets', JSON.stringify({ title: 'Limits', [name]: parsed }));
  });

  When('I create a snippet with {int} tags', async ({ world }, count: number) => {
    await send(world, 'POST', '/snippets', JSON.stringify({ title: 'Limits', tags: Array.from({ length: count }, (_, index) => `tag${index}`) }));
  });

  When('I create a snippet with {int} bytes of HTML', async ({ world }, size: number) => {
    await send(world, 'POST', '/snippets', JSON.stringify({ title: 'Big', html: 'x'.repeat(size) }));
  });

  When('I import a backup with the snippets {string} of {int} bytes each', async ({ world }, ids: string, size: number) => {
    const snippets = ids.split(', ').map((id) => backupSnippet({ id, title: id, html: 'x'.repeat(size) }));
    await send(world, 'POST', '/import', JSON.stringify(backup(snippets)));
  });

  When('I import a backup in which snippet {string} has {string} as {string}', async ({ world }, id: string, value: string, name: string) => {
    const snippets = [backupSnippet({ id: 'first', title: 'first' }), backupSnippet({ id, title: id, [name]: value })];
    await send(world, 'POST', '/import', JSON.stringify(backup(snippets)));
  });

  When('storing the snippet {string} fails during an import of {string}', async ({ world }, failing: string, ids: string) => {
    await world.start();
    world.database.exec(`CREATE TRIGGER fail_import BEFORE INSERT ON snippets WHEN NEW.id = '${failing}' BEGIN SELECT RAISE(ABORT, 'disk failure'); END`);
    const snippets = ids.split(', ').map((id) => backupSnippet({ id, title: id }));
    await send(world, 'POST', '/import', JSON.stringify(backup(snippets)));
  });

  When('a backup with unchanged dates replaces {string} of {string} with {string}', async ({ world }, name: string, title: string, value: string) => {
    const exported = (await world.call('GET', '/export')).body;
    for (const snippet of exported.snippets) if (snippet.title === title) snippet[name] = value;
    expect((await world.call('POST', '/import', JSON.stringify(exported))).status).toBe(201);
  });

  When('I import the exported library again', async ({ world }) => {
    const exported = await world.call('GET', '/export');
    await send(world, 'POST', '/import', exported.text);
  });

  When('I request a preview with:', async ({ world }, table: Table) => {
    await send(world, 'POST', '/run', JSON.stringify({ executionId: randomUUID(), ...table.rowsHash() }));
  });

  When('I search for {int} characters', async ({ world }, count: number) => {
    await send(world, 'POST', '/search', JSON.stringify({ text: 'x'.repeat(count) }));
  });

  When('I wait {int} ms', async ({}, ms: number) => {
    await new Promise((resolve) => setTimeout(resolve, ms));
  });

  Then('the status is {int}', async ({ world }, status: number) => {
    expect(world.response.status, world.response.text).toBe(status);
  });

  Then('the error code is {string}', async ({ world }, code: string) => {
    expect(world.response.body.error.code).toBe(code);
  });

  Then('the response field {string} is {string}', async ({ world }, path: string, value: string) => {
    expect(String(field(world.response.body, path))).toBe(world.fill(value));
  });

  Then('the response field {string} is not {string}', async ({ world }, path: string, value: string) => {
    expect(field(world.response.body, path)).toBeDefined();
    expect(String(field(world.response.body, path))).not.toBe(world.fill(value));
  });

  Then('the response field {string} equals:', async ({ world }, path: string, json: string) => {
    expect(field(world.response.body, path)).toEqual(JSON.parse(json));
  });

  Then('the response lists {string}', async ({ world }, titles: string) => {
    const names = (world.response.body.data as Array<{ title?: string; name?: string }>).map((item) => item.title ?? item.name);
    expect(names).toEqual(titles ? titles.split(', ') : []);
  });

  Then('the response contains {int} entries', async ({ world }, count: number) => {
    expect(world.response.body.data).toHaveLength(count);
  });

  Then('the response text contains {string}', async ({ world }, text: string) => {
    expect(world.response.text).toContain(text);
  });

  Then('the response text does not contain {string}', async ({ world }, text: string) => {
    expect(world.response.text).not.toContain(text);
  });

  Then('the response header {string} is {string}', async ({ world }, name: string, value: string) => {
    expect(world.response.headers[name.toLowerCase()]).toBe(world.fill(value));
  });

  Then('the response header {string} is not {string}', async ({ world }, name: string, value: string) => {
    expect(world.response.headers[name.toLowerCase()]).toBeTruthy();
    expect(world.response.headers[name.toLowerCase()]).not.toBe(world.fill(value));
  });

  Then('the response header {string} is present', async ({ world }, name: string) => {
    expect(world.response.headers[name.toLowerCase()]).toBeTruthy();
  });

  Then('the response header {string} contains {string}', async ({ world }, name: string, value: string) => {
    expect(world.response.headers[name.toLowerCase()]).toContain(value);
  });

  Then('the stored snippet {string} has {string} as {string}', async ({ world }, title: string, value: string, name: string) => {
    await expect.poll(async () => String((await world.stored(title))?.[name]), { timeout: 15_000 }).toBe(value);
  });

  Then('the library is {string}', async ({ world }, titles: string) => {
    await expect.poll(async () => (await world.library()).map((snippet) => snippet.title).sort())
      .toEqual(titles ? titles.split(', ').sort() : []);
  });

  Then('the legacy and the versioned address answer {string} alike', async ({ world }, path: string) => {
    const legacy = await world.call('GET', `/api${path}`);
    const versioned = await world.call('GET', `/api/v1${path}`);
    expect(legacy.status).toBe(versioned.status);
    expect(legacy.status).toBe(200);
    const stable = ({ timestamp: _timestamp, ...body }: Record<string, unknown>) => body;
    expect(stable(legacy.body)).toEqual(stable(versioned.body));
  });

  Then('every documented operation exists', async ({ world }) => {
    const methods = ['get', 'post', 'patch', 'delete'];
    let count = 0;
    for (const [path, operations] of Object.entries<Record<string, unknown>>(world.response.body.paths)) {
      for (const method of Object.keys(operations).filter((name) => methods.includes(name))) {
        const response = await world.call(method.toUpperCase(), path.replace('{id}', 'missing'));
        expect(response.body?.error?.message, `${method} ${path}`).not.toBe('Route not found');
        count += 1;
      }
    }
    expect(count).toBeGreaterThan(15);
  });
};

function backup(snippets: unknown[]) {
  return { version: '0.1.0', exportedAt: '2026-07-09T10:00:00.000Z', snippets };
}

function backupSnippet(overrides: Record<string, unknown>) {
  return {
    id: 'backup', title: 'Backup', description: '', sourceUrl: '', html: '', css: '', javascript: '', tags: [], category: '',
    favorite: false, archived: false, createdAt: '2026-07-09T10:00:00.000Z', updatedAt: '2026-07-09T10:00:00.000Z', ...overrides,
  };
}
