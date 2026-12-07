import { assertValidMemoryContent, type Memory, type MemoryOrigin } from '../domain/memory';
import { MemoryIdempotencyConflictError, MemorySourceNotFoundError } from './memory.errors';
import type { MemoryClock } from './ports/clock';
import type { MemoryIdGenerator } from './ports/id-generator';
import type { MemoryRepository } from './ports/memory-repository';
import type { MemorySourceReader } from './ports/memory-source-reader';

export interface CreateMemoryProposalInput {
  ownerId: string;
  clientMemoryId: string;
  content: string;
  origin: MemoryOrigin;
  sourceConversationId: string;
  sourceMessageId: string;
}

export interface CreateMemoryProposalOutput {
  created: boolean;
  memory: Memory;
}

export class CreateMemoryProposalUseCase {
  constructor(
    private readonly repository: MemoryRepository,
    private readonly sources: MemorySourceReader,
    private readonly idGenerator: MemoryIdGenerator,
    private readonly clock: MemoryClock,
  ) {}

  async execute(input: CreateMemoryProposalInput): Promise<CreateMemoryProposalOutput> {
    assertValidMemoryContent(input.content);
    const source = await this.sources.findOwnedReference(
      input.sourceConversationId,
      input.sourceMessageId,
      input.ownerId,
    );
    if (source === null) {
      throw new MemorySourceNotFoundError();
    }
    const now = this.clock.now();
    const candidate: Memory = {
      id: this.idGenerator.generate(),
      ownerId: input.ownerId,
      clientMemoryId: input.clientMemoryId,
      content: input.content,
      origin: input.origin,
      status: 'proposed',
      provenance: source,
      kind: 'general',
      confidence: input.origin === 'user_statement' ? 1 : 0.5,
      sources: [{ ...source, role: 'origin' }],
      version: 1,
      createdAt: now,
      updatedAt: now,
    };
    const result = await this.repository.create(candidate);
    if (result.outcome === 'conflict') {
      throw new MemoryIdempotencyConflictError();
    }
    return { created: result.outcome === 'created', memory: result.memory };
  }
}
