import {
  type LivingMemoryAssessorInput,
  type LivingMemoryAssessorResult,
  type LivingMemoryEvidenceLabel,
} from './living-memory-assessor.port';
export declare const LIVING_MEMORY_ASSESSOR_MODEL: string;
export declare const LIVING_MEMORY_ASSESSOR_CONTRACT_VERSION: string;
export declare const LIVING_MEMORY_ASSESSOR_MAXIMUM_OUTPUT_TOKENS: number;
export declare const LIVING_MEMORY_ASSESSOR_INSTRUCTIONS: string;
export declare const LIVING_MEMORY_ASSESSOR_INSTRUCTIONS_HASH: string;
export interface LivingMemoryAssessorProviderRequest {
  readonly model: typeof LIVING_MEMORY_ASSESSOR_MODEL;
  readonly instructions: string;
  readonly input: readonly {
    readonly role: 'user';
    readonly content: readonly {
      readonly type: 'input_text';
      readonly text: string;
    }[];
  }[];
  readonly text: {
    readonly format: {
      readonly type: 'json_schema';
      readonly name: 'living_memory_assessment';
      readonly strict: true;
      readonly schema: Readonly<Record<string, unknown>>;
    };
  };
  readonly max_output_tokens: typeof LIVING_MEMORY_ASSESSOR_MAXIMUM_OUTPUT_TOKENS;
  readonly store: false;
}
export declare function buildLivingMemoryAssessorProviderRequest(
  input: LivingMemoryAssessorInput,
): LivingMemoryAssessorProviderRequest;
export declare function estimateLivingMemoryAssessorProviderInputTokens(
  input: LivingMemoryAssessorInput,
): number;
export declare function livingMemoryAssessorJsonSchema(
  labels: readonly LivingMemoryEvidenceLabel[],
): Readonly<Record<string, unknown>>;
export declare const LIVING_MEMORY_ASSESSOR_SCHEMA_HASH: string;
export declare function parseLivingMemoryAssessorResult(
  value: unknown,
): LivingMemoryAssessorResult | null;
