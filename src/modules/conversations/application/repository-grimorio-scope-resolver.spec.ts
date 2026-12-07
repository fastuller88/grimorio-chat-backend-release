import type { Conversation } from '../domain/conversation';
import type { GrimorioLineage } from '../domain/grimorio-lineage';
import type { UserMessage } from '../domain/user-message';
import { RepositoryGrimorioScopeResolver } from './repository-grimorio-scope-resolver';
import type {
  AppendUserMessageResult,
  ConversationRepository,
  MessagePage,
} from './ports/conversation-repository';
import type { GrimorioLineageRepository } from './ports/grimorio-lineage-repository';

class Lineages implements GrimorioLineageRepository {
  readonly defaults = new Map<string, string>();
  getOrCreateDefault(ownerId: string, proposedId: string, now: Date): Promise<GrimorioLineage> {
    const id = this.defaults.get(ownerId) ?? proposedId;
    this.defaults.set(ownerId, id);
    return Promise.resolve({
      id,
      ownerId,
      status: 'active' as const,
      isDefault: true,
      createdAt: now,
      updatedAt: now,
    });
  }
}

class Conversations implements ConversationRepository {
  readonly rows = new Map<string, Conversation>();
  create(conversation: Conversation): Promise<void> {
    this.rows.set(`${conversation.ownerId}:${conversation.id}`, conversation);
    return Promise.resolve();
  }
  findOwnedById(id: string, ownerId: string): Promise<Conversation | null> {
    return Promise.resolve(this.rows.get(`${ownerId}:${id}`) ?? null);
  }
  assignOwnedGrimorioIfMissing(
    id: string,
    ownerId: string,
    grimorioId: string,
  ): Promise<Conversation | null> {
    const key = `${ownerId}:${id}`;
    const row = this.rows.get(key);
    if (row === undefined) return Promise.resolve(null);
    const assigned = row.grimorioId === undefined ? { ...row, grimorioId } : row;
    this.rows.set(key, assigned);
    return Promise.resolve(assigned);
  }
  listOwnedConversations(): Promise<Conversation[]> {
    return Promise.resolve([]);
  }
  appendUserMessage(): Promise<AppendUserMessageResult> {
    throw new Error('not used');
  }
  findLatestOwnedUserMessage(): Promise<UserMessage | null> {
    return Promise.resolve(null);
  }
  findOwnedUserMessageById(): Promise<UserMessage | null> {
    return Promise.resolve(null);
  }
  listOwnedMessages(): Promise<MessagePage> {
    return Promise.resolve({ items: [], nextPosition: null });
  }
  listRecentOwnedMessages(): Promise<UserMessage[]> {
    return Promise.resolve([]);
  }
}

describe('RepositoryGrimorioScopeResolver', () => {
  it('keeps one opaque default lineage per owner and separates owners', async () => {
    const lineages = new Lineages();
    const conversations = new Conversations();
    let sequence = 0;
    const resolver = new RepositoryGrimorioScopeResolver(
      lineages,
      conversations,
      { generate: () => `opaque-lineage-${++sequence}` },
      { now: () => new Date('2026-07-22T12:00:00.000Z') },
    );
    const [first, concurrent, foreign] = await Promise.all([
      resolver.resolveDefaultOwnerScope('owner-a'),
      resolver.resolveDefaultOwnerScope('owner-a'),
      resolver.resolveDefaultOwnerScope('owner-b'),
    ]);
    expect(concurrent.grimorioId).toBe(first.grimorioId);
    expect(foreign.grimorioId).not.toBe(first.grimorioId);
    expect(first.grimorioId).not.toBe('owner-a');
  });

  it('lazily assigns existing owned conversations once and preserves the lineage', async () => {
    const lineages = new Lineages();
    const conversations = new Conversations();
    const createdAt = new Date('2026-07-20T12:00:00.000Z');
    await conversations.create({ id: 'conversation-a', ownerId: 'owner-a', createdAt });
    await conversations.create({ id: 'conversation-b', ownerId: 'owner-a', createdAt });
    let sequence = 0;
    const resolver = new RepositoryGrimorioScopeResolver(
      lineages,
      conversations,
      { generate: () => `opaque-lineage-${++sequence}` },
      { now: () => new Date('2026-07-22T12:00:00.000Z') },
    );
    const [first, concurrent] = await Promise.all([
      resolver.resolveOwnedConversationScope({
        ownerId: 'owner-a',
        conversationId: 'conversation-a',
      }),
      resolver.resolveOwnedConversationScope({
        ownerId: 'owner-a',
        conversationId: 'conversation-a',
      }),
    ]);
    const secondConversation = await resolver.resolveOwnedConversationScope({
      ownerId: 'owner-a',
      conversationId: 'conversation-b',
    });
    const reread = await resolver.resolveOwnedConversationScope({
      ownerId: 'owner-a',
      conversationId: 'conversation-a',
    });
    expect(first).toEqual(concurrent);
    expect(secondConversation?.grimorioId).toBe(first?.grimorioId);
    expect(reread).toEqual(first);
    await expect(
      resolver.resolveOwnedConversationScope({
        ownerId: 'owner-b',
        conversationId: 'conversation-a',
      }),
    ).resolves.toBeNull();
  });
});
