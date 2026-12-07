export type ConversationPrimaryIntent =
  | 'social_connection'
  | 'conceptual_explanation'
  | 'personal_reflection'
  | 'practical_action'
  | 'technical_problem'
  | 'clarification';
export type ConversationTone = 'casual' | 'warm' | 'neutral' | 'direct';
export type ConversationDepth = 'brief' | 'moderate' | 'deep';
export type ConversationStructure = 'prose' | 'steps' | 'comparison';
export type ConversationGuidanceConfidence = 'low' | 'medium' | 'high';
export interface ConversationGuidance {
  readonly primaryIntent: ConversationPrimaryIntent;
  readonly tone: ConversationTone;
  readonly depth: ConversationDepth;
  readonly structure: ConversationStructure;
  readonly confidence: ConversationGuidanceConfidence;
}
export declare function selectConversationGuidance(
  currentUserMessage: string,
): ConversationGuidance | undefined;
export declare function formatConversationGuidance(guidance: ConversationGuidance): string;
