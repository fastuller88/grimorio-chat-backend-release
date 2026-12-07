import type {
  SavedResponsePage,
  SavedResponsePosition,
  SavedResponseRepository,
} from './ports/saved-response-repository';

export class ListSavedResponsesUseCase {
  constructor(private readonly savedResponses: SavedResponseRepository) {}

  execute(
    ownerId: string,
    after: SavedResponsePosition | null,
    limit: number,
  ): Promise<SavedResponsePage> {
    return this.savedResponses.listOwned(ownerId, after, limit);
  }
}
