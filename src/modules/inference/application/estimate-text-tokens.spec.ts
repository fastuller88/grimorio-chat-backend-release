import { estimateTextTokens } from './estimate-text-tokens';

describe('estimateTextTokens', () => {
  it('uses the repository heuristic without adding a tokenizer dependency', () => {
    expect(estimateTextTokens('')).toBe(0);
    expect(estimateTextTokens('1234')).toBe(1);
    expect(estimateTextTokens('12345')).toBe(2);
  });
});
