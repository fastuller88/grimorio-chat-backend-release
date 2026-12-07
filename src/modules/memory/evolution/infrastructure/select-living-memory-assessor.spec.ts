import { DisabledLivingMemoryAssessor } from '../application/disabled-living-memory-assessor';
import { OpenAiLivingMemoryAssessor } from './openai-living-memory-assessor';
import { selectLivingMemoryAssessor } from './select-living-memory-assessor';

const base = {
  selection: 'openai' as const,
  nodeEnvironment: 'development' as const,
  mode: 'shadow' as const,
  apiKey: 'synthetic-key-not-used',
  timeoutMs: 60_000,
};

describe('selectLivingMemoryAssessor', () => {
  it('constructs no provider client while memory assessment is disabled', () => {
    const clientFactory = jest.fn();

    expect(
      selectLivingMemoryAssessor({ ...base, selection: 'disabled' }, clientFactory),
    ).toBeInstanceOf(DisabledLivingMemoryAssessor);
    expect(
      selectLivingMemoryAssessor(
        { ...base, selection: 'fake', nodeEnvironment: 'test' },
        clientFactory,
      ),
    ).toBeInstanceOf(DisabledLivingMemoryAssessor);
    expect(clientFactory).not.toHaveBeenCalled();
  });

  it('constructs Nano only for development shadow or candidate-write modes', () => {
    const clientFactory = jest.fn().mockReturnValue({ create: jest.fn() });

    expect(selectLivingMemoryAssessor(base, clientFactory)).toBeInstanceOf(
      OpenAiLivingMemoryAssessor,
    );
    expect(
      selectLivingMemoryAssessor({ ...base, mode: 'candidate_write' }, clientFactory),
    ).toBeInstanceOf(OpenAiLivingMemoryAssessor);
    expect(clientFactory).toHaveBeenCalledTimes(2);
    expect(() =>
      selectLivingMemoryAssessor(
        { ...base, nodeEnvironment: 'production', mode: 'off' },
        clientFactory,
      ),
    ).toThrow('Invalid living memory assessor selection');
    expect(() => selectLivingMemoryAssessor({ ...base, apiKey: '' }, clientFactory)).toThrow(
      'missing_api_key',
    );
  });
});
