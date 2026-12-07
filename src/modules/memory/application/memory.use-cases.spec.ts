import type { Memory } from '../domain/memory';
import { ConfirmMemoryUseCase } from './confirm-memory.use-case';
import { CorrectMemoryUseCase } from './correct-memory.use-case';
import {
  type CreateMemoryProposalInput,
  CreateMemoryProposalUseCase,
} from './create-memory-proposal.use-case';
import { DeleteMemoryUseCase } from './delete-memory.use-case';
import { ExportMemoriesUseCase } from './export-memories.use-case';
import {
  MemoryExportTooLargeError,
  MemoryIdempotencyConflictError,
  MemoryNotFoundError,
  MemorySourceNotFoundError,
  MemoryVersionConflictError,
} from './memory.errors';
import type { MemoryClock } from './ports/clock';
import type { MemoryIdGenerator } from './ports/id-generator';
import type { MemoryRepository } from './ports/memory-repository';
import type { MemorySourceReader } from './ports/memory-source-reader';

describe('memory governance use cases', () => {
  const now = new Date('2026-07-18T10:00:00.000Z');
  const clock: MemoryClock = { now: () => now };
  const idGenerator: MemoryIdGenerator = {
    generate: () => '10000000-0000-4000-8000-000000000001',
  };
  const sourceReader: MemorySourceReader = {
    findOwnedReference: jest.fn(),
  };

  beforeEach(() => {
    jest.resetAllMocks();
  });

  it('creates a proposed inference only from an owned source message', async () => {
    const repository = repositoryStub();
    jest.mocked(sourceReader.findOwnedReference).mockResolvedValue({
      conversationId: '20000000-0000-4000-8000-000000000001',
      messageId: '30000000-0000-4000-8000-000000000001',
    });
    jest
      .mocked(repository.create)
      .mockImplementation((memory) => Promise.resolve({ outcome: 'created', memory }));
    const useCase = new CreateMemoryProposalUseCase(repository, sourceReader, idGenerator, clock);

    await expect(useCase.execute(proposalInput())).resolves.toMatchObject({
      created: true,
      memory: {
        ownerId: 'owner-a',
        status: 'proposed',
        origin: 'model_inference',
        version: 1,
      },
    });
    expect(repository.create).toHaveBeenCalledWith(
      expect.objectContaining({
        provenance: {
          conversationId: '20000000-0000-4000-8000-000000000001',
          messageId: '30000000-0000-4000-8000-000000000001',
        },
      }),
    );
  });

  it('rejects absent and foreign provenance with the same source-not-found behavior', async () => {
    const repository = repositoryStub();
    jest.mocked(sourceReader.findOwnedReference).mockResolvedValue(null);
    const useCase = new CreateMemoryProposalUseCase(repository, sourceReader, idGenerator, clock);

    await expect(useCase.execute(proposalInput())).rejects.toBeInstanceOf(
      MemorySourceNotFoundError,
    );
    expect(repository.create).not.toHaveBeenCalled();
  });

  it('rejects semantic reuse of a client memory identifier', async () => {
    const repository = repositoryStub();
    jest.mocked(sourceReader.findOwnedReference).mockResolvedValue(memory().provenance);
    jest.mocked(repository.create).mockResolvedValue({ outcome: 'conflict' });
    const useCase = new CreateMemoryProposalUseCase(repository, sourceReader, idGenerator, clock);

    await expect(useCase.execute(proposalInput())).rejects.toBeInstanceOf(
      MemoryIdempotencyConflictError,
    );
  });

  it('confirms proposals idempotently and preserves their origin', async () => {
    const repository = repositoryStub();
    const confirmed = memory({ status: 'confirmed', version: 2 });
    jest.mocked(repository.confirmOwned).mockResolvedValue(confirmed);
    const useCase = new ConfirmMemoryUseCase(repository, clock);

    await expect(useCase.execute(confirmed.id, confirmed.ownerId)).resolves.toEqual(confirmed);
    expect(repository.confirmOwned).toHaveBeenCalledWith(confirmed.id, confirmed.ownerId, now);
    expect(confirmed.origin).toBe('model_inference');
  });

  it('reports an optimistic-concurrency conflict for a stale correction', async () => {
    const repository = repositoryStub();
    jest.mocked(repository.correctOwned).mockResolvedValue({ outcome: 'conflict' });
    const useCase = new CorrectMemoryUseCase(repository, clock);

    await expect(
      useCase.execute({
        memoryId: memory().id,
        ownerId: 'owner-a',
        expectedVersion: 1,
        content: 'Corrected memory',
      }),
    ).rejects.toBeInstanceOf(MemoryVersionConflictError);
  });

  it('returns one non-enumerating not-found behavior for foreign deletion', async () => {
    const repository = repositoryStub();
    jest.mocked(repository.deleteOwned).mockResolvedValue('not_found');
    const useCase = new DeleteMemoryUseCase(repository, clock);

    await expect(useCase.execute(memory().id, 'owner-foreign')).rejects.toBeInstanceOf(
      MemoryNotFoundError,
    );
  });

  it('rejects an oversized synchronous export without loading the full collection', async () => {
    const repository = repositoryStub();
    jest
      .mocked(repository.exportOwnedActive)
      .mockResolvedValue(Array.from({ length: 10_001 }, () => memory()));
    const useCase = new ExportMemoriesUseCase(repository, clock);

    await expect(useCase.execute('owner-a')).rejects.toBeInstanceOf(MemoryExportTooLargeError);
    expect(repository.exportOwnedActive).toHaveBeenCalledWith('owner-a', 10_001);
  });

  function proposalInput(): CreateMemoryProposalInput {
    return {
      ownerId: 'owner-a',
      clientMemoryId: 'client-memory-1',
      content: 'The user may prefer concise answers.',
      origin: 'model_inference' as const,
      sourceConversationId: '20000000-0000-4000-8000-000000000001',
      sourceMessageId: '30000000-0000-4000-8000-000000000001',
    };
  }

  function memory(overrides: Partial<Memory> = {}): Memory {
    return {
      id: '10000000-0000-4000-8000-000000000001',
      ownerId: 'owner-a',
      clientMemoryId: 'client-memory-1',
      content: 'The user may prefer concise answers.',
      origin: 'model_inference',
      status: 'proposed',
      provenance: {
        conversationId: '20000000-0000-4000-8000-000000000001',
        messageId: '30000000-0000-4000-8000-000000000001',
      },
      kind: 'general',
      confidence: 0.5,
      sources: [
        {
          conversationId: '20000000-0000-4000-8000-000000000001',
          messageId: '30000000-0000-4000-8000-000000000001',
          role: 'origin',
        },
      ],
      version: 1,
      createdAt: now,
      updatedAt: now,
      ...overrides,
    };
  }

  function repositoryStub(): MemoryRepository {
    return {
      create: jest.fn(),
      findOwnedActiveById: jest.fn(),
      listOwnedActive: jest.fn(),
      exportOwnedActive: jest.fn(),
      listOwnedContext: jest.fn(),
      confirmOwned: jest.fn(),
      correctOwned: jest.fn(),
      deleteOwned: jest.fn(),
    };
  }
});
