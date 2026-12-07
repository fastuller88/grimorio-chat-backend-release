import type { OstarContextRecord } from './ostar-context-contracts';
export declare function resolveOstarSharedReference(
  currentUserMessage: string,
  candidates: readonly OstarContextRecord[],
): readonly OstarContextRecord[];
export declare function normalizeOstarReferent(value: string): string;
