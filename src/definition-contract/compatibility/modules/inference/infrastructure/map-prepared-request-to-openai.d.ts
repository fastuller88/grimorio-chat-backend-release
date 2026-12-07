import type { ResponseCreateParamsStreaming } from 'openai/resources/responses/responses';
import type { PreparedModelRequest } from '../application/prepared-model-request';
import type { ResolvedInputImage } from '../application/language-model.port';
import type { PreparedConversationMinimalPolicyRequest } from '../application/prepared-conversation-minimal-policy-request';
import type { PreparedHumanApprovedConversationRequest } from '../application/prepared-human-approved-conversation-request';
import type { PreparedContextConvivenciaRequest } from '../application/prepared-context-convivencia-request';
import type { PreparedSabioMinimalPrinciplesRequest } from '../application/prepared-sabio-minimal-principles-request';
import type { PreparedSabioSufficiencyRequest } from '../application/prepared-sabio-sufficiency-request';
import type { PreparedSabioCoreRequest } from '../application/prepared-sabio-core-request';
export interface PreparedOpenAIRequestContent {
  readonly instructions: string;
  readonly input: Exclude<NonNullable<ResponseCreateParamsStreaming['input']>, string>;
}
export declare function mapPreparedRequestToOpenAI(
  request:
    | PreparedModelRequest
    | PreparedConversationMinimalPolicyRequest
    | PreparedHumanApprovedConversationRequest
    | PreparedContextConvivenciaRequest
    | PreparedSabioCoreRequest
    | PreparedSabioMinimalPrinciplesRequest
    | PreparedSabioSufficiencyRequest,
  resolvedInputImages?: readonly ResolvedInputImage[],
): PreparedOpenAIRequestContent;
