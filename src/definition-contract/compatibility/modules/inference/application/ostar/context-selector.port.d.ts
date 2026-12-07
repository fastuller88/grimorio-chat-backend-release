import type {
  OstarContextLayer,
  OstarContextRecord,
  OstarSelectorLimits,
} from './ostar-context-contracts';
export declare const OSTAR_ORDINARY_CONTEXT_SELECTOR: unique symbol;
export declare const CANONICAL_LIBRARY_CONTEXT_SELECTOR: unique symbol;
export interface ContextSelectorCandidate {
  readonly label: string;
  readonly title?: string;
  readonly aliases?: readonly string[];
  readonly tags?: readonly string[];
  readonly semanticDescription?: string;
  readonly layer: OstarContextLayer;
  readonly status: 'candidate' | 'meaning_supported' | 'confirmed';
  readonly content: string;
  readonly estimatedTokens: number;
  readonly sourceRole?: 'user' | 'assistant' | 'application';
  readonly semanticType?: NonNullable<OstarContextRecord['semanticType']>;
}
export interface ContextSelectorInput {
  readonly route: 'ordinary-remote-selection';
  readonly currentUserMessage: string;
  readonly recentConversation?: readonly {
    readonly role: 'user' | 'assistant';
    readonly content: string;
  }[];
  readonly candidates: readonly ContextSelectorCandidate[];
  readonly limits: OstarSelectorLimits;
}
export interface ContextSelectorDecision {
  readonly selectedLabels: readonly string[];
}
export interface ContextSelectorPort {
  select(input: ContextSelectorInput): Promise<ContextSelectorDecision>;
}
export declare class DeterministicFakeContextSelector implements ContextSelectorPort {
  private readonly selections;
  constructor(selections: Readonly<Record<string, readonly string[]>>);
  select(input: ContextSelectorInput): Promise<ContextSelectorDecision>;
}
