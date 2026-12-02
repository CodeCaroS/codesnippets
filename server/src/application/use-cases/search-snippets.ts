import { SnippetRepository } from '../../domain/snippet-repository.js';
import { SnippetPage, SnippetPageRequest, SnippetSearchQuery } from '../../domain/snippet.js';

export class SearchSnippetsUseCase {
  constructor(private readonly repository: SnippetRepository) {}

  async execute(query: SnippetSearchQuery, page: SnippetPageRequest): Promise<SnippetPage> {
    return this.repository.findPage(query, page);
  }
}
