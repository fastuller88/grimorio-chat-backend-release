export const MEMORY_CLOCK = Symbol('MEMORY_CLOCK');

export interface MemoryClock {
  now(): Date;
}
