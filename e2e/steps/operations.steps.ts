import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { createServer } from 'node:net';
import type { AddressInfo } from 'node:net';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import Database from 'better-sqlite3';
import { loadConfig } from '../../server/dist/config/config.js';
import { createRateLimiter } from '../../server/dist/api/middleware/rate-limit.js';
import { After, expect, Given, Then, When } from '../support/world';

type Table = { rowsHash(): Record<string, string> };

const root = fileURLToPath(new URL('../..', import.meta.url));
const entry = join(root, 'server/dist/index.js');
const state = { config: {} as Record<string, unknown>, output: '', exitCode: null as number | null, seconds: 0, network: '' };
const cleanups: Array<() => void> = [];

After(async () => {
  for (const cleanup of cleanups.splice(0).reverse()) cleanup();
});

const docker = (...args: string[]): string => execFileSync('docker', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
const tryDocker = (...args: string[]) => spawnSync('docker', args, { stdio: 'ignore' });

const freePort = () => new Promise<number>((resolve) => {
  const probe = createServer().listen(0, '127.0.0.1', () => {
    const { port } = probe.address() as AddressInfo;
    probe.close(() => resolve(port));
  });
});

const built = new Set<string>();
const build = (target: string) => {
  if (!built.has(target)) docker('build', '-q', '--target', target, '-t', `csn-spec-${target}`, root);
  built.add(target);
  return `csn-spec-${target}`;
};

const container = (name: string, args: string[], image: string, command: string[] = []) => {
  tryDocker('rm', '-f', name);
  cleanups.push(() => tryDocker('rm', '-f', name));
  docker('run', '-d', '--name', name, ...args, image, ...command);
};

const startServer = async (databasePath: string) => {
  const port = await freePort();
  const child = spawn(process.execPath, [entry], { env: { ...process.env, PORT: String(port), HOST: '127.0.0.1', DATABASE_PATH: databasePath, CODESNIPPETS_API_TOKEN: '' }, stdio: 'ignore' });
  const exited = new Promise((resolve) => child.once('exit', resolve));
  const url = `http://127.0.0.1:${port}/api/v1`;
  await expect.poll(async () => fetch(`${url}/health`).then((response) => response.status, () => 0)).toBe(200);
  return { url, stop: async () => { child.kill(); await exited; } };
};

When('the configuration is empty', async () => {
  state.config = loadConfig({});
});

When('the configuration has:', async ({}, table: Table) => {
  state.config = loadConfig(table.rowsHash());
});

Then('the setting {string} is {string}', async ({}, name: string, value: string) => {
  expect(String(state.config[name])).toBe(value);
});

When('the server starts with {string} as {string}', async ({}, value: string, variable: string) => {
  const result = spawnSync(process.execPath, [entry], { env: { ...process.env, DATABASE_PATH: ':memory:', ALLOW_NON_LOOPBACK_HOST: '', [variable]: value }, encoding: 'utf8', timeout: 15_000 });
  state.exitCode = result.status;
  state.output = result.stderr;
});

Then('it exits with an error about {string}', async ({}, text: string) => {
  expect(state.exitCode).toBe(1);
  expect(state.output).toContain(text);
});

When('a client was limited and its time window has passed', async ({}) => {
  const limiter = createRateLimiter({ max: 1, windowMs: 50 });
  const call = (ip: string) => new Promise<number>((resolve) => {
    const response = { setHeader() {}, locals: {}, status(code: number) { resolve(code); return this; }, json() {} };
    limiter({ ip, socket: {} } as never, response as never, () => resolve(200));
  });
  expect(await call('a')).toBe(200);
  expect(await call('a')).toBe(429);
  await new Promise((resolve) => setTimeout(resolve, 80));
  state.exitCode = await call('a');
});

Then('the client is accepted again', async () => expect(state.exitCode).toBe(200));

When('the server starts with a database in a missing folder', async ({ world }) => {
  const path = join(world.folder, 'new', 'deep', 'library.db');
  const server = await startServer(path);
  world.variables.set('database', path);
  state.exitCode = (await fetch(`${server.url}/snippets`)).status;
  await server.stop();
});

Then('the database exists and snippets can be listed', async ({ world }) => {
  expect(existsSync(world.variables.get('database') ?? '')).toBe(true);
  expect(state.exitCode).toBe(200);
});

Given('an old database without source URLs contains {string}', async ({ world }, title: string) => {
  const path = join(world.folder, 'old.db');
  const old = new Database(path);
  old.exec(`CREATE TABLE snippets (id TEXT PRIMARY KEY, title TEXT NOT NULL, description TEXT DEFAULT '', html TEXT DEFAULT '', css TEXT DEFAULT '',
    javascript TEXT DEFAULT '', category TEXT DEFAULT '', favorite INTEGER DEFAULT 0, archived INTEGER DEFAULT 0, created_at TEXT NOT NULL, updated_at TEXT NOT NULL)`);
  old.prepare('INSERT INTO snippets (id, title, created_at, updated_at) VALUES (?, ?, ?, ?)').run('old', title, '2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z');
  old.close();
  world.variables.set('database', path);
});

When('the server starts with that database', async ({ world }) => {
  const server = await startServer(world.variables.get('database') ?? '');
  world.variables.set('snippet', await (await fetch(`${server.url}/snippets/old`)).text());
  await server.stop();
});

Then('{string} is readable with an empty source URL', async ({ world }, title: string) => {
  expect(JSON.parse(world.variables.get('snippet') ?? '{}').data).toMatchObject({ title, sourceUrl: '' });
});

// --- Containers

Given('the server container runs', async () => {
  container('csn-spec-server', ['-e', 'ALLOW_NON_LOOPBACK_HOST=true', '-e', 'CODESNIPPETS_API_TOKEN=', '-p', '127.0.0.1::3001', '--health-interval', '1s', '--health-start-period', '1s'], build('server'));
  await expect.poll(() => docker('inspect', '-f', '{{.State.Health.Status}}', 'csn-spec-server'), { timeout: 30_000 }).toBe('healthy');
});

Given('the server container uses a volume that belongs to root', async () => {
  const image = build('server');
  tryDocker('rm', '-f', 'csn-spec-server');
  tryDocker('volume', 'rm', 'csn-spec-data');
  docker('volume', 'create', 'csn-spec-data');
  cleanups.push(() => tryDocker('volume', 'rm', 'csn-spec-data'));
  docker('run', '--rm', '--entrypoint', 'sh', '-v', 'csn-spec-data:/data', image, '-c', 'touch /data/old && chown -R root:root /data');
  container('csn-spec-server', ['-e', 'ALLOW_NON_LOOPBACK_HOST=true', '-p', '127.0.0.1::3001', '-v', 'csn-spec-data:/data'], image);
});

Given('the API does not answer in the server container', async () => {
  container('csn-spec-server', ['--entrypoint', 'sleep', '--health-interval', '1s', '--health-retries', '1', '--health-start-period', '0s'], build('server'), ['60']);
});

const published = (name: string, port: number) => `http://${docker('port', name, `${port}/tcp`).split('\n')[0]}`;

Then('its log contains {string}', async ({}, text: string) => {
  const result = spawnSync('docker', ['logs', 'csn-spec-server'], { encoding: 'utf8' });
  expect(result.stdout + result.stderr).toContain(text);
});

Then('its process runs as user {int}', async ({}, uid: number) => {
  expect(docker('exec', 'csn-spec-server', 'sh', '-c', "grep '^Uid' /proc/1/status").split(/\s+/).slice(1)).toEqual(Array(4).fill(String(uid)));
});

Then('a snippet can be stored and read', async () => {
  const url = `${published('csn-spec-server', 3001)}/api/v1/snippets`;
  const body = JSON.stringify({ title: 'Volume' });
  await expect.poll(() => fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', 'Idempotency-Key': 'volume-check-1' }, body }).then((response) => response.status, () => 0), { timeout: 20_000 }).toBe(201);
  expect(await (await fetch(url)).json()).toMatchObject({ total: 1 });
});

When('the container is stopped', async () => {
  const start = Date.now();
  docker('stop', '-t', '20', 'csn-spec-server');
  state.seconds = (Date.now() - start) / 1000;
});

Then('it exits with code {int} within {int} seconds', async ({}, code: number, seconds: number) => {
  expect(Number(docker('inspect', '-f', '{{.State.ExitCode}}', 'csn-spec-server'))).toBe(code);
  expect(state.seconds).toBeLessThan(seconds);
});

Then('the container becomes {string}', async ({}, status: string) => {
  await expect.poll(() => docker('inspect', '-f', '{{.State.Health.Status}}', 'csn-spec-server'), { timeout: 30_000 }).toBe(status);
});

Given('the client and server containers run', async () => {
  const images = [build('server'), build('client')] as const;
  tryDocker('rm', '-f', 'csn-spec-server', 'csn-spec-client');
  tryDocker('network', 'rm', 'csn-spec');
  docker('network', 'create', 'csn-spec');
  cleanups.push(() => tryDocker('network', 'rm', 'csn-spec'));
  container('csn-spec-server', ['--network', 'csn-spec', '--network-alias', 'codesnippets-server', '-e', 'ALLOW_NON_LOOPBACK_HOST=true'], images[0]);
  container('csn-spec-client', ['--network', 'csn-spec', '-p', '127.0.0.1::80'], images[1]);
  state.network = published('csn-spec-client', 80);
  await expect.poll(() => fetch(`${state.network}/api/v1/health`).then((response) => response.status, () => 0), { timeout: 30_000 }).toBe(200);
});

Then('the client serves the application at {string}', async ({}, path: string) => {
  const response = await fetch(state.network + path);
  expect(response.status).toBe(200);
  expect(await response.text()).toContain('<div id="root">');
});

Then('the client sends the header {string} with {string}', async ({}, name: string, text: string) => {
  expect((await fetch(state.network)).headers.get(name)).toContain(text);
});

Then('the browser shows the workspace of the container', async ({ page }) => {
  await page.goto(state.network);
  await expect(page.getByText('No snippets here yet.')).toBeVisible();
});

Then('a snippet saved in the container browser is stored', async ({ page }) => {
  await page.getByRole('button', { name: 'New Snippet' }).click();
  await page.getByRole('button', { name: 'Create Workspace Snippet' }).click();
  await expect(page.locator('.snippet-rail-item__title')).toHaveText('New Custom Snippet');
});
