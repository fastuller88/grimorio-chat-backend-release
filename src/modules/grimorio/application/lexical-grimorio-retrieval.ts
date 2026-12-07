import type { RetrievedKnowledgeChunk } from '../domain/grimorio';
import { GrimorioNotFoundError } from './grimorio.errors';
import type { GrimorioRepository } from './ports/grimorio-repository';
import type {
  GrimorioRetrievalInput,
  GrimorioRetrievalPort,
  GrimorioRetrievalResult,
} from './ports/grimorio-retrieval.port';

const QUERY_STOP_WORDS = new Set([
  'algo',
  'como',
  'con',
  'conversar',
  'de',
  'del',
  'el',
  'en',
  'especial',
  'esta',
  'este',
  'la',
  'las',
  'lo',
  'los',
  'me',
  'nada',
  'para',
  'por',
  'que',
  'queria',
  'solo',
  'the',
  'un',
  'una',
  'y',
  'yo',
]);

export class LexicalGrimorioRetrieval implements GrimorioRetrievalPort {
  constructor(private readonly repository: GrimorioRepository) {}

  async retrieve(input: GrimorioRetrievalInput): Promise<GrimorioRetrievalResult> {
    const releaseId = input.releaseId ?? (await this.repository.getCurrentRelease())?.releaseId;
    if (releaseId === undefined) return { releaseId: null, releaseVersion: null, chunks: [] };
    const release = await this.repository.findRelease(releaseId);
    if (release === null) throw new GrimorioNotFoundError();
    const versions = await this.repository.findVersions(release.versionIds);
    const terms = tokenize(input.query).filter((term) => !QUERY_STOP_WORDS.has(term));
    if (terms.length === 0) {
      return { releaseId, releaseVersion: release.clientReleaseId, chunks: [] };
    }
    const candidates: Array<{ score: number; chunk: RetrievedKnowledgeChunk }> = [];
    for (const version of versions) {
      const metadataTerms = new Set(
        tokenize(`${version.title} ${version.tags.join(' ')} ${version.aliases.join(' ')}`, 200),
      );
      for (const chunk of version.chunks) {
        const headingTerms = new Set(tokenize(chunk.headingPath.join(' '), 200));
        const contentTerms = new Set(tokenize(chunk.content, 2_000));
        const score = terms.reduce(
          (total, term) =>
            total +
            (metadataTerms.has(term) ? 3 : 0) +
            (headingTerms.has(term) ? 2 : 0) +
            (contentTerms.has(term) ? 1 : 0),
          0,
        );
        if (score > 0)
          candidates.push({
            score,
            chunk: {
              releaseId,
              documentVersionId: version.id,
              chunkId: chunk.id,
              headingPath: [...chunk.headingPath],
              ordinal: chunk.ordinal,
              content: chunk.content,
              estimatedTokens: chunk.estimatedTokens,
            },
          });
      }
    }
    candidates.sort(
      (a, b) =>
        b.score - a.score ||
        a.chunk.documentVersionId.localeCompare(b.chunk.documentVersionId) ||
        a.chunk.ordinal - b.chunk.ordinal,
    );
    const chunks: RetrievedKnowledgeChunk[] = [];
    let tokens = 0;
    for (const candidate of candidates) {
      if (
        chunks.length >= input.limit ||
        tokens + candidate.chunk.estimatedTokens > input.tokenBudget
      )
        continue;
      chunks.push(candidate.chunk);
      tokens += candidate.chunk.estimatedTokens;
    }
    return { releaseId, releaseVersion: release.clientReleaseId, chunks };
  }
}

function tokenize(value: string, limit = 20): string[] {
  return [
    ...new Set(
      value
        .toLowerCase()
        .normalize('NFKC')
        .split(/[^\p{L}\p{N}]+/u)
        .filter((term) => term.length >= 2),
    ),
  ].slice(0, limit);
}
