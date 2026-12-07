import { formatRetrievedKnowledgeContext } from './format-retrieved-knowledge-context';

describe('formatRetrievedKnowledgeContext', () => {
  it('returns null when retrieval has no chunks', () => {
    expect(formatRetrievedKnowledgeContext([])).toBeNull();
  });

  it('preserves headings and separates retrieved chunks deterministically', () => {
    expect(
      formatRetrievedKnowledgeContext([
        {
          releaseId: 'release-1',
          documentVersionId: 'version-1',
          chunkId: 'chunk-1',
          headingPath: ['Archive', 'First'],
          ordinal: 0,
          content: 'First reference',
          estimatedTokens: 3,
        },
        {
          releaseId: 'release-1',
          documentVersionId: 'version-2',
          chunkId: 'chunk-2',
          headingPath: ['Guide'],
          ordinal: 1,
          content: 'Second reference',
          estimatedTokens: 3,
        },
      ]),
    ).toBe('Archive > First\nFirst reference\n\nGuide\nSecond reference');
  });
});
