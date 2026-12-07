export interface KnowledgeDocument {
  id: string;
  clientDocumentId: string;
  slug: string;
  createdBy: string;
  createdAt: Date;
}

export interface KnowledgeChunk {
  id: string;
  headingPath: string[];
  ordinal: number;
  content: string;
  checksum: string;
  estimatedTokens: number;
}

export interface KnowledgeDocumentVersion {
  id: string;
  clientVersionId: string;
  documentId: string;
  version: number;
  title: string;
  normalizedText: string;
  sourceChecksum: string;
  tags: string[];
  aliases: string[];
  chunks: KnowledgeChunk[];
  createdBy: string;
  createdAt: Date;
}

export type GrimorioReleaseStatus = 'draft' | 'published' | 'superseded';

export interface GrimorioRelease {
  id: string;
  clientReleaseId: string;
  versionIds: string[];
  status: GrimorioReleaseStatus;
  createdBy: string;
  createdAt: Date;
  publishedAt: Date | null;
}

export interface CurrentGrimorioRelease {
  releaseId: string;
  revision: number;
  activatedAt: Date;
}

export interface RetrievedKnowledgeChunk {
  releaseId: string;
  documentVersionId: string;
  chunkId: string;
  headingPath: string[];
  ordinal: number;
  content: string;
  estimatedTokens: number;
}
