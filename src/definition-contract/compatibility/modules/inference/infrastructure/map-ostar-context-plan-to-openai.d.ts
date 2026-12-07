import type { OstarContextPlan } from '../application/ostar/ostar-context-contracts';
import type { ResolvedInputImage } from '../application/language-model.port';
export interface PreparedOstarOpenAIRequest {
  readonly model: string;
  readonly instructions: string;
  readonly input: readonly {
    readonly role: 'developer' | 'user' | 'assistant';
    readonly content: readonly {
      readonly type: 'input_text' | 'output_text' | 'input_image';
      readonly text?: string;
      readonly image_url?: string;
      readonly detail?: 'auto';
    }[];
  }[];
  readonly store: false;
  readonly max_output_tokens: number;
}
export declare function mapOstarContextPlanToOpenAI(
  plan: OstarContextPlan,
  options: {
    readonly model: string;
    readonly maxOutputTokens: number;
  },
  resolvedInputImages?: readonly ResolvedInputImage[],
): PreparedOstarOpenAIRequest;
