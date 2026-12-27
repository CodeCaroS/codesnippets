import { mkdtempSync, rmSync } from 'node:fs';
import { Agent, createServer, request as httpRequest, type IncomingHttpHeaders, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import type { createApp } from '../../server/src/api/server.js';
import type { createDatabase } from '../../server/src/infrastructure/database/database.js';

const clientDist = fileURLToPath(new URL('../../client/dist', import.meta.url));

export type AppOptions = NonNullable<Parameters<typeof createApp>[0]>;
/** The compiled server in browser runs, its sources in Vitest and mutation runs. */
export type Backend = { createApp: typeof createApp; createDatabase: typeof createDatabase };

export type ApiResponse = { status: number; headers: IncomingHttpHeaders; text: string; body: any };
export type Snippet = { id: string; title: string; updatedAt: string; [key: string]: unknown };

/** One real server with its own in-memory database and the production client, per scenario. */
export class World {
  url = '';
  options: AppOptions = { rateLimit: { max: 100_000 } };
  readonly database: ReturnType<typeof createDatabase>;
  headers: Record<string, string> = {};
  response: ApiResponse = { status: 0, headers: {}, text: '', body: undefined };
  ids = new Map<string, string>();
  etags = new Map<string, string>();
  variables = new Map<string, string>();
  requests: Array<{ method: string; path: string }> = [];
  serviceRequests: string[] = [];
  dialogs: string[] = [];
  release: () => void = () => {};
  readonly folder = mkdtempSync(join(tmpdir(), 'codesnippets-spec-'));
  // Reused connections keep long mutation runs from exhausting local ports.
  private readonly agent = new Agent({ keepAlive: true });
  private server: Server | undefined;
  private service: Server | undefined;

  constructor(private readonly backend: Backend) {
    this.database = backend.createDatabase(':memory:');
  }

  async start(): Promise<void> {
    if (this.server) return;
    const api = this.backend.createApp({ ...this.options, database: this.database, logRequests: false });
    const app = express();
    app.use((request, response, next) => {
      if (!request.path.startsWith('/api')) return next();
      this.requests.push({ method: request.method, path: request.path });
      return api(request, response);
    });
    app.use(express.static(clientDist));
    app.use((_request, response) => response.sendFile(join(clientDist, 'index.html')));
    this.server = createServer(app);
    await new Promise<void>((resolve) => this.server?.listen(0, '127.0.0.1', resolve));
    this.url = `http://127.0.0.1:${(this.server.address() as AddressInfo).port}`;
  }

  /** Another local web server, for proving that a preview cannot reach it. */
  async startService(): Promise<string> {
    const service = createServer((request, response) => {
      this.serviceRequests.push(request.url ?? '');
      response.end('service');
    });
    this.service = service;
    await new Promise<void>((resolve) => service.listen(0, '127.0.0.1', resolve));
    return `http://127.0.0.1:${(service.address() as AddressInfo).port}/`;
  }

  async stop(): Promise<void> {
    this.agent.destroy();
    this.service?.closeAllConnections();
    this.service?.close();
    this.server?.closeAllConnections();
    await new Promise<void>((resolve) => (this.server ? this.server.close(() => resolve()) : resolve()));
    if (this.database.open) this.database.close();
    rmSync(this.folder, { recursive: true, force: true });
  }

  /** Replaces {id:Title}, {etag:Title} and {name} placeholders. */
  fill(text: string): string {
    return text.replace(/\{(id|etag):([^}]+)\}|\{(\w+)\}/g, (match, kind, title, name) => {
      const value = name ? this.variables.get(name) : (kind === 'id' ? this.ids : this.etags).get(title);
      return value ?? match;
    });
  }

  async call(method: string, path: string, body?: string, headers: Record<string, string> = {}): Promise<ApiResponse> {
    await this.start();
    const target = path.startsWith('/api') ? path : `/api/v1${path}`;
    return new Promise((resolve, reject) => {
      const request = httpRequest(this.url + target, {
        agent: this.agent,
        method,
        headers: { ...(body === undefined ? {} : { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(body) }), ...headers },
      }, (response) => {
        const chunks: Buffer[] = [];
        response.on('data', (chunk: Buffer) => chunks.push(chunk));
        response.on('end', () => {
          const text = Buffer.concat(chunks).toString();
          let parsed: unknown;
          try {
            parsed = JSON.parse(text);
          } catch {
            parsed = undefined;
          }
          resolve({ status: response.statusCode ?? 0, headers: response.headers, text, body: parsed });
        });
      });
      request.on('error', reject);
      request.end(body);
    });
  }

  async create(fields: Record<string, unknown>): Promise<Snippet> {
    const response = await this.call('POST', '/snippets', JSON.stringify(fields));
    if (response.status !== 201) throw new Error(`Could not create snippet: ${response.status} ${response.text}`);
    this.remember(response);
    // Distinct timestamps keep "newest first" deterministic.
    await new Promise((resolve) => setTimeout(resolve, 5));
    return response.body.data;
  }

  remember(response: ApiResponse): void {
    const snippet = response.body?.data as Snippet | undefined;
    if (!snippet?.id || typeof snippet.title !== 'string') return;
    this.ids.set(snippet.title, snippet.id);
    if (response.headers.etag) this.etags.set(snippet.title, response.headers.etag);
  }

  async library(): Promise<Snippet[]> {
    return (await this.call('GET', '/export')).body.snippets;
  }

  async stored(title: string): Promise<Snippet | undefined> {
    const id = this.ids.get(title);
    return (await this.library()).find((snippet) => (id ? snippet.id === id : snippet.title === title));
  }
}
