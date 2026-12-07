import type {
  RelatedMemorySelectionInput,
  RelatedMemorySelectionResult,
} from '../domain/memory-evolution';

export const RELATED_MEMORY_SELECTOR = Symbol('RELATED_MEMORY_SELECTOR');

export interface RelatedMemorySelectorPort {
  select(input: RelatedMemorySelectionInput): Promise<RelatedMemorySelectionResult>;
}
