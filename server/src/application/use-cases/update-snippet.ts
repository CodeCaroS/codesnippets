import { NotFoundError, PreconditionFailedError } from '../errors.js';
import { SnippetRepository } from '../../domain/snippet-repository.js';
import { Snippet, SnippetId, UpdateSnippetCommand } from '../../domain/snippet.js';

export class UpdateSnippetUseCase {
  constructor(private readonly repository: SnippetRepository) {}

  async execute(id: SnippetId, command: UpdateSnippetCommand, expectedUpdatedAt?: string): Promise<Snippet> {
    const result = await this.repository.update(id, command, expectedUpdatedAt);

    if (result.status === 'not-found') {
      throw new NotFoundError('Snippet not found', { id });
    }

    if (result.status === 'conflict') {
      throw new PreconditionFailedError('Snippet changed since it was loaded', {
        id,
        currentUpdatedAt: result.snippet.updatedAt.toISOString(),
      });
    }

    return result.snippet;
  }
}
