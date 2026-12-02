import { SnippetRepository, type SnippetUpdateResult } from '../domain/snippet-repository.js';
import { Snippet, SnippetId, SnippetPage, SnippetPageRequest, SnippetSearchQuery, UpdateSnippetCommand, applySnippetUpdate, normalizeSnippetTags } from '../domain/snippet.js';

export class InMemorySnippetRepository implements SnippetRepository {
  private readonly items = new Map<SnippetId, Snippet>();

  async findById(id: SnippetId): Promise<Snippet | null> {
    return this.items.get(id) ?? null;
  }

  async findAll(query: SnippetSearchQuery = {}): Promise<Snippet[]> {
    return this.filter(query);
  }

  async findPage(query: SnippetSearchQuery, page: SnippetPageRequest): Promise<SnippetPage> {
    const matches = this.filter(query);
    return { snippets: matches.slice(page.offset, page.offset + page.limit), total: matches.length };
  }

  async saveMany(snippets: Snippet[]): Promise<void> {
    for (const snippet of snippets) await this.save(snippet);
  }

  async save(snippet: Snippet): Promise<void> {
    this.items.set(snippet.id, { ...snippet, tags: normalizeSnippetTags(snippet.tags) });
  }

  async update(id: SnippetId, command: UpdateSnippetCommand, expectedUpdatedAt?: string): Promise<SnippetUpdateResult> {
    const snippet = this.items.get(id);

    if (!snippet) {
      return { status: 'not-found' };
    }

    if (expectedUpdatedAt && snippet.updatedAt.toISOString() !== expectedUpdatedAt) {
      return { status: 'conflict', snippet };
    }

    const updated = applySnippetUpdate(snippet, command);
    this.items.set(id, updated);
    return { status: 'updated', snippet: updated };
  }

  async delete(id: SnippetId): Promise<boolean> {
    return this.items.delete(id);
  }

  private filter(query: SnippetSearchQuery): Snippet[] {
    return Array.from(this.items.values()).filter((snippet) => {
      const matchesText = query.text
        ? [snippet.title, snippet.description, snippet.sourceUrl, snippet.html, snippet.css, snippet.javascript]
            .join(' ')
            .toLowerCase()
            .includes(query.text.toLowerCase())
        : true;
      const matchesCategory = query.category ? snippet.category === query.category : true;
      const matchesFavorite = query.favorite !== undefined ? snippet.favorite === query.favorite : true;
      const matchesArchived = query.archived !== undefined ? snippet.archived === query.archived : true;
      const matchesTags = query.tags?.length
        ? query.tags.some((tag) => snippet.tags.includes(tag.toLowerCase()))
        : true;

      return matchesText && matchesCategory && matchesFavorite && matchesArchived && matchesTags;
    });
  }
}
