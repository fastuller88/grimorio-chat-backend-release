import type { RetrievedKnowledgeChunk } from '../../domain/grimorio';

export const GRIMORIO_RETRIEVAL_PORT = Symbol('GRIMORIO_RETRIEVAL_PORT');

export interface GrimorioRetrievalInput {
  query: string;
  limit: number;
  tokenBudget: number;
  releaseId?: string;
}

export interface GrimorioRetrievalResult {
  releaseId: string | null;
  releaseVersion: string | null;
  chunks: RetrievedKnowledgeChunk[];
}

export interface GrimorioRetrievalPort {
  retrieve(input: GrimorioRetrievalInput): Promise<GrimorioRetrievalResult>;
}
