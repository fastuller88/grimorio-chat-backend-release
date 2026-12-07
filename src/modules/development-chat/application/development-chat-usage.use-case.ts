import type { OwnedConversationUsageReader } from '../../conversations/application/owned-conversation-usage-reader';
import { ConversationNotFoundError } from '../../conversations/application/conversation.errors';

const MAX_USAGE_ROWS = 100;
const TOKENS_PER_MILLION = 1_000_000;
const PRICING_VERSION = '2026-07-19';
const PRICING_SOURCE_URL = 'https://developers.openai.com/api/docs/pricing';

interface TokenRates {
  inputUsdPerMillion: number;
  outputUsdPerMillion: number;
}

const STANDARD_TOKEN_RATES: ReadonlyArray<{ modelPrefix: string; rates: TokenRates }> = [
  { modelPrefix: 'gpt-5.6-sol', rates: { inputUsdPerMillion: 5, outputUsdPerMillion: 30 } },
  { modelPrefix: 'gpt-5.6-terra', rates: { inputUsdPerMillion: 2.5, outputUsdPerMillion: 15 } },
  { modelPrefix: 'gpt-5.6-luna', rates: { inputUsdPerMillion: 1, outputUsdPerMillion: 6 } },
  { modelPrefix: 'gpt-5-mini', rates: { inputUsdPerMillion: 0.25, outputUsdPerMillion: 2 } },
  { modelPrefix: 'gpt-5-nano', rates: { inputUsdPerMillion: 0.05, outputUsdPerMillion: 0.4 } },
];

export interface DevelopmentChatUsageItem {
  responseId: string;
  completedAt: string;
  model: string;
  costModel: string | null;
  tokenCountKind: 'provider_reported' | 'estimated';
  inputTokenCount: number | null;
  outputTokenCount: number | null;
  totalTokenCount: number | null;
  estimatedCostUsd: number | null;
}

export interface DevelopmentChatUsageSummary {
  conversationId: string;
  items: DevelopmentChatUsageItem[];
  totals: {
    requestCount: number;
    inputTokenCount: number;
    outputTokenCount: number;
    totalTokenCount: number;
    estimatedCostUsd: number | null;
    unpricedRequestCount: number;
  };
  pricing: {
    currency: 'USD';
    version: string;
    sourceUrl: string;
    basis: 'standard_uncached_text';
    displayedRequestLimit: number;
  };
}

export class DevelopmentChatUsageUseCase {
  constructor(
    private readonly usageReader: OwnedConversationUsageReader,
    private readonly simulationModel: string,
  ) {}

  async execute(conversationId: string, ownerId: string): Promise<DevelopmentChatUsageSummary> {
    const persisted = await this.usageReader.readRecentOwnedConversationUsage(
      conversationId,
      ownerId,
      MAX_USAGE_ROWS,
    );
    if (persisted === null) {
      throw new ConversationNotFoundError();
    }
    const items = persisted.map((item): DevelopmentChatUsageItem => {
      const inputTokenCount = item.usage.inputTokenCount ?? null;
      const outputTokenCount = item.usage.outputTokenCount ?? null;
      const totalTokenCount =
        item.usage.totalTokenCount ??
        (inputTokenCount === null || outputTokenCount === null
          ? null
          : inputTokenCount + outputTokenCount);
      const costModel = item.usage.model.startsWith('deterministic-')
        ? this.simulationModel
        : item.usage.model;
      return {
        responseId: item.responseId,
        completedAt: item.completedAt.toISOString(),
        model: item.usage.model,
        costModel,
        tokenCountKind: item.usage.model.startsWith('deterministic-')
          ? 'estimated'
          : 'provider_reported',
        inputTokenCount,
        outputTokenCount,
        totalTokenCount,
        estimatedCostUsd: this.estimateCost(costModel, inputTokenCount, outputTokenCount),
      };
    });
    const pricedCosts = items.flatMap((item) =>
      item.estimatedCostUsd === null ? [] : [item.estimatedCostUsd],
    );
    return {
      conversationId,
      items,
      totals: {
        requestCount: items.length,
        inputTokenCount: this.sum(items.map((item) => item.inputTokenCount)),
        outputTokenCount: this.sum(items.map((item) => item.outputTokenCount)),
        totalTokenCount: this.sum(items.map((item) => item.totalTokenCount)),
        estimatedCostUsd:
          pricedCosts.length === 0 && items.length > 0
            ? null
            : this.roundUsd(this.sum(pricedCosts)),
        unpricedRequestCount: items.filter((item) => item.estimatedCostUsd === null).length,
      },
      pricing: {
        currency: 'USD',
        version: PRICING_VERSION,
        sourceUrl: PRICING_SOURCE_URL,
        basis: 'standard_uncached_text',
        displayedRequestLimit: MAX_USAGE_ROWS,
      },
    };
  }

  private estimateCost(
    model: string,
    inputTokenCount: number | null,
    outputTokenCount: number | null,
  ): number | null {
    if (inputTokenCount === null || outputTokenCount === null) {
      return null;
    }
    if (model.startsWith('deterministic-')) {
      return 0;
    }
    const rates = STANDARD_TOKEN_RATES.find(({ modelPrefix }) =>
      model.startsWith(modelPrefix),
    )?.rates;
    if (rates === undefined) {
      return null;
    }
    return this.roundUsd(
      (inputTokenCount * rates.inputUsdPerMillion + outputTokenCount * rates.outputUsdPerMillion) /
        TOKENS_PER_MILLION,
    );
  }

  private sum(values: Array<number | null>): number {
    return values.reduce<number>((total, value) => total + (value ?? 0), 0);
  }

  private roundUsd(value: number): number {
    return Math.round(value * 1_000_000_000) / 1_000_000_000;
  }
}
