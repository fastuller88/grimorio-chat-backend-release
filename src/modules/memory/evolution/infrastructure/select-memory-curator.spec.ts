import { DisabledMemoryCurator } from '../application/disabled-memory-curator';
import { FakeMemoryCurator } from '../application/fake-memory-curator';
import { OpenAiMemoryCurator } from './openai-memory-curator';
import { selectMemoryCurator } from './select-memory-curator';

const base = {
  nodeEnvironment: 'development' as const,
  mode: 'shadow' as const,
  apiKey: 'synthetic-key-not-used',
  timeoutMs: 60_000,
  syntheticTest: false,
};

describe('selectMemoryCurator', () => {
  it('does not construct a provider client when disabled or fake', () => {
    const clientFactory = jest.fn();
    expect(selectMemoryCurator({ ...base, selection: 'disabled' }, clientFactory)).toBeInstanceOf(
      DisabledMemoryCurator,
    );
    expect(
      selectMemoryCurator(
        {
          ...base,
          selection: 'fake',
          nodeEnvironment: 'test',
          syntheticTest: true,
        },
        clientFactory,
      ),
    ).toBeInstanceOf(FakeMemoryCurator);
    expect(clientFactory).not.toHaveBeenCalled();
  });

  it('constructs OpenAI only for development shadow or candidate write', () => {
    const clientFactory = jest.fn().mockReturnValue({ create: jest.fn() });
    expect(selectMemoryCurator({ ...base, selection: 'openai' }, clientFactory)).toBeInstanceOf(
      OpenAiMemoryCurator,
    );
    expect(clientFactory).toHaveBeenCalledTimes(1);
    expect(
      selectMemoryCurator({ ...base, selection: 'openai', mode: 'candidate_write' }, clientFactory),
    ).toBeInstanceOf(OpenAiMemoryCurator);
    expect(clientFactory).toHaveBeenCalledTimes(2);
    for (const input of [
      { ...base, selection: 'openai' as const, nodeEnvironment: 'production' as const },
      { ...base, selection: 'fake' as const },
    ])
      expect(() => selectMemoryCurator(input, clientFactory)).toThrow(
        'Invalid memory evolution curator selection',
      );
  });
});
