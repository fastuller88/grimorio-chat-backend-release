import type {
  PreparedCurrentUserImage,
  PreparedMessage,
  PreparedReferenceBlock,
} from './prepared-model-request';
import type {
  PreparedPersonalMemory,
  PreparedSelectionDiagnostics,
} from './prepared-human-approved-conversation-request';
export interface PreparedContextConvivenciaRequest {
  readonly stableIdentity: {
    readonly id: 'sabio-context-identity-v1';
    readonly version: string;
    readonly contentHash: string;
    readonly status: 'experimental';
  };
  readonly approvedFoundation: {
    readonly id: 'sabio-approved-foundation-v1';
    readonly version: string;
    readonly contentHash: string;
  };
  readonly contextPolicy: {
    readonly id: 'context-convivencia-policy';
    readonly version: string;
    readonly contentHash: string;
    readonly status: 'experimental';
  };
  readonly voiceExamples: {
    readonly id: 'sabio-voice-examples-v1';
    readonly version: string;
    readonly contentHash: string;
    readonly status: 'experimental';
  };
  readonly instructions: readonly {
    readonly kind:
      | 'approved_foundation'
      | 'stable_identity'
      | 'conversation_policy'
      | 'voice_examples'
      | 'conversation_timeline';
    readonly authority: 'application';
    readonly provenance: 'foundation:approved_application_context';
    readonly content: string;
  }[];
  readonly memory: readonly PreparedPersonalMemory[];
  readonly messages: readonly PreparedMessage[];
  readonly currentUserImage?: PreparedCurrentUserImage;
  readonly references?: readonly PreparedReferenceBlock[];
  readonly diagnostics: {
    readonly historyTurnCount: number;
    readonly memoryCount: number;
    readonly knowledgeChunkCount: number;
    readonly historySelection: PreparedSelectionDiagnostics;
    readonly memorySelection: PreparedSelectionDiagnostics;
    readonly knowledgeSelection: PreparedSelectionDiagnostics;
    readonly estimatedTokensByLayer: {
      readonly foundation: number;
      readonly identity: number;
      readonly policy: number;
      readonly voiceExamples: number;
      readonly conversationTimeline: number;
      readonly memory: number;
      readonly history: number;
      readonly currentMessage: number;
      readonly grimorioKnowledge: number;
      readonly total: number;
    };
  };
}
