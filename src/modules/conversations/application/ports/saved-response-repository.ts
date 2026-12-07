import type { SavedResponse, SavedResponseItem } from '../../domain/saved-response';

export const SAVED_RESPONSE_REPOSITORY = Symbol('SAVED_RESPONSE_REPOSITORY');

export interface SavedResponsePosition {
  savedAt: Date;
  responseId: string;
}

export interface SavedResponsePage {
  items: SavedResponseItem[];
  nextPosition: SavedResponsePosition | null;
}

export interface SavedResponseRepository {
  save(reference: SavedResponse): Promise<SavedResponse>;
  removeOwned(responseId: string, ownerId: string): Promise<void>;
  isOwnedSaved(responseId: string, ownerId: string): Promise<boolean>;
  listOwned(
    ownerId: string,
    after: SavedResponsePosition | null,
    limit: number,
  ): Promise<SavedResponsePage>;
}
