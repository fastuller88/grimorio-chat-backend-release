import type { MemoryEpisodeInput } from '../domain/memory-evolution';
export declare const MEMORY_CURATOR_CONTRACT_VERSION: string;
export declare const MEMORY_CURATOR_PROMPT_VERSION: string;
export declare const MEMORY_CURATOR_PROVIDER_REQUEST_VERSION: string;
export declare const MEMORY_CURATOR_PROMPT: string;
export declare const MEMORY_CURATOR_PROMPT_HASH: string;
export declare const memoryCuratorResultJsonSchema: Readonly<{
  readonly type: 'object';
  readonly additionalProperties: false;
  readonly required: readonly ['outcome', 'abstentionReason', 'proposals'];
  readonly properties: {
    readonly outcome: {
      readonly type: 'string';
      readonly enum: readonly ['completed', 'refused', 'truncated', 'invalid'];
    };
    readonly abstentionReason: {
      readonly type: readonly ['string', 'null'];
    };
    readonly proposals: {
      readonly type: 'array';
      readonly maxItems: 3;
      readonly items: {
        readonly type: 'object';
        readonly additionalProperties: false;
        readonly required: readonly [
          'proposalId',
          'scope',
          'action',
          'kind',
          'claim',
          'subject',
          'evidence',
          'relatedMemoryIds',
          'explicitness',
          'futureUtility',
          'temporalScope',
          'sensitivity',
          'rationaleCode',
        ];
        readonly properties: {
          readonly proposalId: {
            readonly type: 'string';
          };
          readonly scope: {
            readonly type: 'object';
            readonly additionalProperties: false;
            readonly required: readonly ['ownerId', 'grimorioId'];
            readonly properties: {
              readonly ownerId: {
                readonly type: 'string';
              };
              readonly grimorioId: {
                readonly type: 'string';
              };
            };
          };
          readonly action: {
            readonly type: 'string';
            readonly enum: readonly [
              'ignore',
              'observe',
              'create_candidate',
              'correct_existing',
              'forget_existing',
            ];
          };
          readonly kind: {
            readonly type: readonly ['string', 'null'];
            readonly enum: readonly [
              'personal_fact',
              'preference',
              'conversation_convention',
              'project_state',
              'episode',
              'symbol',
              null,
            ];
          };
          readonly claim: {
            readonly type: readonly ['string', 'null'];
          };
          readonly subject: {
            readonly type: readonly ['string', 'null'];
            readonly enum: readonly ['user', 'project', 'conversation', 'shared_symbol', null];
          };
          readonly evidence: {
            readonly type: 'array';
            readonly minItems: 1;
            readonly maxItems: 8;
            readonly items: {
              readonly type: 'object';
              readonly additionalProperties: false;
              readonly required: readonly [
                'ownerId',
                'grimorioId',
                'conversationId',
                'messageId',
                'role',
                'observedAt',
              ];
              readonly properties: {
                readonly conversationId: {
                  readonly type: 'string';
                };
                readonly messageId: {
                  readonly type: 'string';
                };
                readonly role: {
                  readonly type: 'string';
                  readonly enum: readonly ['user', 'assistant'];
                };
                readonly observedAt: {
                  readonly type: 'string';
                  readonly format: 'date-time';
                };
                readonly ownerId: {
                  readonly type: 'string';
                };
                readonly grimorioId: {
                  readonly type: 'string';
                };
              };
            };
          };
          readonly relatedMemoryIds: {
            readonly type: 'array';
            readonly maxItems: 3;
            readonly items: {
              readonly type: 'string';
            };
          };
          readonly explicitness: {
            readonly type: 'string';
            readonly enum: readonly [
              'explicit_request',
              'explicit_statement',
              'repeated',
              'inferred',
            ];
          };
          readonly futureUtility: {
            readonly type: 'string';
            readonly enum: readonly ['low', 'medium', 'high'];
          };
          readonly temporalScope: {
            readonly type: 'string';
            readonly enum: readonly ['transient', 'bounded', 'durable', 'unknown'];
          };
          readonly sensitivity: {
            readonly type: 'string';
            readonly enum: readonly ['normal', 'sensitive', 'highly_sensitive', 'secret'];
          };
          readonly rationaleCode: {
            readonly type: 'string';
          };
        };
      };
    };
  };
}>;
export declare const MEMORY_CURATOR_PROVIDER_SCHEMA_HASH: string;
export interface MemoryCuratorProviderRequest {
  readonly model: string;
  readonly instructions: string;
  readonly input: readonly {
    readonly role: 'user';
    readonly content: string;
  }[];
  readonly reasoning: {
    readonly effort: 'low';
  };
  readonly text: {
    readonly verbosity: 'low';
    readonly format: {
      readonly type: 'json_schema';
      readonly name: string;
      readonly strict: true;
      readonly schema: typeof memoryCuratorResultJsonSchema;
    };
  };
  readonly max_output_tokens: 400;
  readonly store: false;
  readonly service_tier: 'default';
}
export declare function buildMemoryCuratorProviderRequest(
  input: MemoryEpisodeInput,
): MemoryCuratorProviderRequest;
export interface MemoryCuratorProviderInputTokenEstimate {
  readonly episodeTokens: number;
  readonly relatedMemoryTokens: number;
  readonly instructionTokens: number;
  readonly schemaTokens: number;
  readonly overheadTokens: number;
  readonly totalTokens: number;
}
export declare function estimateMemoryCuratorProviderInputTokens(
  input: MemoryEpisodeInput,
): MemoryCuratorProviderInputTokenEstimate;
export declare function canonicalJson(value: unknown): string;
