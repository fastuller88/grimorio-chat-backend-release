export const MEMORY_ID_GENERATOR = Symbol('MEMORY_ID_GENERATOR');

export interface MemoryIdGenerator {
  generate(): string;
}
