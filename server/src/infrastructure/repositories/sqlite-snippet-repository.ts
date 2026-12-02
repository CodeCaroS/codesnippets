import { randomUUID } from 'node:crypto';
import { SnippetRepository, type SnippetUpdateResult } from '../../domain/snippet-repository.js';
import { Snippet, SnippetId, SnippetPage, SnippetPageRequest, SnippetSearchQuery, UpdateSnippetCommand, applySnippetUpdate, normalizeSnippetTags } from '../../domain/snippet.js';
import type { SQLiteDatabase } from '../database/database.js';

interface SnippetRow {
  id: string;
  title: string;
  description: string;
  source_url: string;
  html: string;
  css: string;
  javascript: string;
  category: string;
  favorite: number;
  archived: number;
  created_at: string;
  updated_at: string;
}

export class SQLiteSnippetRepository implements SnippetRepository {
  constructor(private readonly db: SQLiteDatabase) {}

  async findById(id: SnippetId): Promise<Snippet | null> {
    const row = this.db.prepare('SELECT * FROM snippets WHERE id = ?').get(id) as SnippetRow | undefined;

    if (!row) {
      return null;
    }

    return this.mapRows([row])[0] ?? null;
  }

  async findAll(query: SnippetSearchQuery = {}): Promise<Snippet[]> {
    const { whereClause, params } = this.buildWhere(query);
    const rows = this.db
      .prepare(`SELECT s.* FROM snippets s ${whereClause} ${this.buildOrder(query)}`)
      .all(...params) as SnippetRow[];

    return this.mapRows(rows);
  }

  async findPage(query: SnippetSearchQuery, page: SnippetPageRequest): Promise<SnippetPage> {
    const { whereClause, params } = this.buildWhere(query);
    const { total } = this.db.prepare(`SELECT COUNT(*) AS total FROM snippets s ${whereClause}`).get(...params) as { total: number };
    const rows = this.db
      .prepare(`SELECT s.* FROM snippets s ${whereClause} ${this.buildOrder(query)} LIMIT ? OFFSET ?`)
      .all(...params, page.limit, page.offset) as SnippetRow[];

    return { snippets: this.mapRows(rows), total };
  }

  async save(snippet: Snippet): Promise<void> {
    await this.saveMany([snippet]);
  }

  async saveMany(snippets: Snippet[]): Promise<void> {
    const saveSnippet = (entity: Snippet): void => {
      this.db.prepare(
        `INSERT INTO snippets (
          id, title, description, source_url, html, css, javascript, category, favorite, archived, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET
          title = excluded.title,
          description = excluded.description,
          source_url = excluded.source_url,
          html = excluded.html,
          css = excluded.css,
          javascript = excluded.javascript,
          category = excluded.category,
          favorite = excluded.favorite,
          archived = excluded.archived,
          created_at = excluded.created_at,
          updated_at = excluded.updated_at`
      ).run(
        entity.id,
        entity.title,
        entity.description,
        entity.sourceUrl.trim(),
        entity.html,
        entity.css,
        entity.javascript,
        entity.category,
        entity.favorite ? 1 : 0,
        entity.archived ? 1 : 0,
        entity.createdAt.toISOString(),
        entity.updatedAt.toISOString(),
      );

      this.syncTags(entity.id, entity.tags);
    };

    this.db.transaction(() => {
      snippets.forEach(saveSnippet);
      this.cleanupOrphanTags();
    })();
  }

  async update(id: SnippetId, command: UpdateSnippetCommand, expectedUpdatedAt?: string): Promise<SnippetUpdateResult> {
    const updateSnippet = this.db.transaction((): SnippetUpdateResult => {
      const row = this.db.prepare('SELECT * FROM snippets WHERE id = ?').get(id) as SnippetRow | undefined;
      if (!row) return { status: 'not-found' };

      const [existing] = this.mapRows([row]);
      if (!existing) return { status: 'not-found' };
      if (expectedUpdatedAt && existing.updatedAt.toISOString() !== expectedUpdatedAt) {
        return { status: 'conflict', snippet: existing };
      }

      const updated = applySnippetUpdate(existing, command);
      this.db.prepare(
        `UPDATE snippets SET
          title = ?, description = ?, source_url = ?, html = ?, css = ?, javascript = ?,
          category = ?, favorite = ?, archived = ?, updated_at = ?
        WHERE id = ? AND updated_at = ?`,
      ).run(
        updated.title,
        updated.description,
        updated.sourceUrl.trim(),
        updated.html,
        updated.css,
        updated.javascript,
        updated.category,
        updated.favorite ? 1 : 0,
        updated.archived ? 1 : 0,
        updated.updatedAt.toISOString(),
        id,
        existing.updatedAt.toISOString(),
      );
      this.syncTags(id, updated.tags);
      this.cleanupOrphanTags();
      return { status: 'updated', snippet: updated };
    });

    return updateSnippet();
  }

  async delete(id: SnippetId): Promise<boolean> {
    const deleted = this.db.transaction((snippetId: SnippetId) => {
      const result = this.db.prepare('DELETE FROM snippets WHERE id = ?').run(snippetId);
      this.cleanupOrphanTags();
      return result.changes > 0;
    });

    return deleted(id);
  }

  async listCategories(): Promise<Array<{ id: string; name: string }>> {
    const rows = this.db
      .prepare(`SELECT DISTINCT category AS name FROM snippets WHERE TRIM(category) <> '' ORDER BY category ASC`)
      .all() as Array<{ name: string }>;

    return rows.map((row) => ({ id: row.name, name: row.name }));
  }

  private buildWhere(query: SnippetSearchQuery): { whereClause: string; params: unknown[] } {
    const conditions: string[] = [];
    const params: unknown[] = [];

    if (query.archived !== undefined) {
      conditions.push('s.archived = ?');
      params.push(query.archived ? 1 : 0);
    }

    if (query.favorite !== undefined) {
      conditions.push('s.favorite = ?');
      params.push(query.favorite ? 1 : 0);
    }

    if (query.category?.trim()) {
      conditions.push('s.category = ?');
      params.push(query.category.trim());
    }

    if (query.text?.trim()) {
      const text = `%${query.text.trim().replace(/[\\%_]/g, '\\$&')}%`;
      const columns = ['s.title', 's.description', 's.source_url', 's.html', 's.css', 's.javascript'];
      conditions.push(`(${columns.map((column) => `${column} LIKE ? ESCAPE '\\'`).join(' OR ')})`);
      params.push(text, text, text, text, text, text);
    }

    if (query.tags?.length) {
      const tags = normalizeSnippetTags(query.tags);
      const placeholders = tags.map(() => '?').join(', ');
      conditions.push(`EXISTS (
        SELECT 1 FROM snippet_tags st
        INNER JOIN tags t ON t.id = st.tag_id
        WHERE st.snippet_id = s.id AND t.name IN (${placeholders})
      )`);
      params.push(...tags);
    }

    return { whereClause: conditions.length ? `WHERE ${conditions.join(' AND ')}` : '', params };
  }

  private buildOrder(query: SnippetSearchQuery): string {
    const sortColumn = {
      updatedAt: 's.updated_at',
      createdAt: 's.created_at',
      title: 's.title',
    }[query.sort ?? 'updatedAt'];

    const direction = query.direction === 'asc' ? 'ASC' : 'DESC';
    return `ORDER BY ${sortColumn} ${direction}, s.id ASC`;
  }

  private mapRows(rows: SnippetRow[]): Snippet[] {
    const tagRows = this.db
      .prepare(
        `SELECT st.snippet_id AS snippetId, t.name FROM tags t
         INNER JOIN snippet_tags st ON st.tag_id = t.id
         WHERE st.snippet_id IN (SELECT value FROM json_each(?))
         ORDER BY t.name ASC`,
      )
      .all(JSON.stringify(rows.map((row) => row.id))) as Array<{ snippetId: string; name: string }>;

    const tagsBySnippet = new Map<string, string[]>();
    for (const { snippetId, name } of tagRows) {
      const tags = tagsBySnippet.get(snippetId);
      if (tags) tags.push(name);
      else tagsBySnippet.set(snippetId, [name]);
    }

    return rows.map((row) => this.toSnippet(row, tagsBySnippet.get(row.id) ?? []));
  }

  private toSnippet(row: SnippetRow, tags: string[]): Snippet {
    return {
      id: row.id,
      title: row.title,
      description: row.description,
      sourceUrl: row.source_url,
      html: row.html,
      css: row.css,
      javascript: row.javascript,
      tags,
      category: row.category,
      favorite: Boolean(row.favorite),
      archived: Boolean(row.archived),
      createdAt: new Date(row.created_at),
      updatedAt: new Date(row.updated_at),
    };
  }

  private syncTags(snippetId: SnippetId, tags: string[]): void {
    const normalizedTags = normalizeSnippetTags(tags);
    this.db.prepare('DELETE FROM snippet_tags WHERE snippet_id = ?').run(snippetId);

    for (const name of normalizedTags) {
      this.db.prepare('INSERT INTO tags (id, name) VALUES (?, ?) ON CONFLICT(name) DO NOTHING').run(randomUUID(), name);
      this.db.prepare(
        `INSERT INTO snippet_tags (snippet_id, tag_id)
         SELECT ?, id FROM tags WHERE name = ?
         ON CONFLICT(snippet_id, tag_id) DO NOTHING`,
      ).run(snippetId, name);
    }
  }

  private cleanupOrphanTags(): void {
    this.db.prepare('DELETE FROM tags WHERE id NOT IN (SELECT DISTINCT tag_id FROM snippet_tags)').run();
  }
}
