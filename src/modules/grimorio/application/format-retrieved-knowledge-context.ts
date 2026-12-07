import type { RetrievedKnowledgeChunk } from '../domain/grimorio';

export function formatRetrievedKnowledgeContext(
  chunks: readonly RetrievedKnowledgeChunk[],
): string | null {
  if (chunks.length === 0) {
    return null;
  }

  return chunks.map((chunk) => `${chunk.headingPath.join(' > ')}\n${chunk.content}`).join('\n\n');
}
