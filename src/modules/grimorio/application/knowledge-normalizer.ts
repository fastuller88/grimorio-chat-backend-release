import { createHash, randomUUID } from 'node:crypto';

import type { KnowledgeChunk } from '../domain/grimorio';

export interface StructuredKnowledgeSection {
  heading: string;
  content: string;
}

export interface NormalizedKnowledge {
  normalizedText: string;
  sourceChecksum: string;
  chunks: KnowledgeChunk[];
}

const MAX_CHUNK_LENGTH = 1_200;

export function normalizeKnowledge(sections: StructuredKnowledgeSection[]): NormalizedKnowledge {
  const normalized = sections.map((section) => ({
    heading: normalizeWhitespace(section.heading),
    content: normalizeWhitespace(section.content),
  }));
  if (
    normalized.length === 0 ||
    normalized.some((section) => !section.heading || !section.content)
  ) {
    throw new Error('Knowledge sections must contain heading and content');
  }
  const normalizedText = normalized
    .map((section) => `# ${section.heading}\n\n${section.content}`)
    .join('\n\n');
  const chunks: KnowledgeChunk[] = [];
  for (const section of normalized) {
    for (const part of splitBounded(section.content)) {
      chunks.push({
        id: randomUUID(),
        headingPath: [section.heading],
        ordinal: chunks.length,
        content: part,
        checksum: checksum(part),
        estimatedTokens: Math.max(1, Math.ceil(part.length / 4)),
      });
    }
  }
  return { normalizedText, sourceChecksum: checksum(normalizedText), chunks };
}

function normalizeWhitespace(value: string): string {
  return value.trim().replace(/\s+/gu, ' ');
}

function splitBounded(content: string): string[] {
  if (content.length <= MAX_CHUNK_LENGTH) return [content];
  const words = content.split(' ');
  const parts: string[] = [];
  let current = '';
  for (const word of words) {
    if (current.length > 0 && current.length + word.length + 1 > MAX_CHUNK_LENGTH) {
      parts.push(current);
      current = word;
    } else {
      current = current.length === 0 ? word : `${current} ${word}`;
    }
  }
  if (current.length > 0) parts.push(current);
  return parts;
}

function checksum(value: string): string {
  return createHash('sha256').update(value, 'utf8').digest('hex');
}
