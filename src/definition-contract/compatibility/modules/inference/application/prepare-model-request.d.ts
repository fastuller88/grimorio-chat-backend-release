import { type PrepareModelRequestLayersInput } from './prepare-model-request-layers';
import type { PreparedModelRequest } from './prepared-model-request';
import type { PreparedCurrentUserImage } from './prepared-model-request';
export interface PrepareModelRequestInput extends PrepareModelRequestLayersInput {
  readonly responseModeOverride?: string;
  readonly currentUserImage?: Omit<PreparedCurrentUserImage, 'provenance'>;
}
export type { PrepareHistoryMessageInput } from './prepare-model-request-layers';
export declare function prepareModelRequest(input: PrepareModelRequestInput): PreparedModelRequest;
