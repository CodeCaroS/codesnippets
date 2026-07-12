import { NotFoundError } from '../errors.js';
import { Snippet, SnippetId } from '../../domain/snippet.js';
import { SnippetRepository } from '../../domain/snippet-repository.js';
import { UpdateSnippetUseCase } from './update-snippet.js';

export class FavoriteSnippetUseCase {
  constructor(private readonly repository: SnippetRepository) {}

  async execute(id: SnippetId): Promise<Snippet> {
    const snippet = await this.repository.findById(id);

    if (!snippet) {
      throw new NotFoundError('Snippet not found', { id });
    }

    return new UpdateSnippetUseCase(this.repository).execute(
      id,
      { favorite: !snippet.favorite },
      snippet.updatedAt.toISOString(),
    );
  }
}
