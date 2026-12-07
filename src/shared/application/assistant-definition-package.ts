import type {
  InferenceContextPolicy,
  ModelRequestPreparer,
} from '../../modules/inference/application/model-request-preparer';
import type { CanonicalSabioLibraryPort } from '../../modules/grimorio/application/ports/canonical-sabio-library.port';
import type {
  SabioCanonicalHistoryLimits,
  SabioRuntimeProfile,
  SabioRuntimeProfileId,
} from '../../modules/inference/application/sabio-runtime-profile';

export const ASSISTANT_DEFINITION_PACKAGE = Symbol('ASSISTANT_DEFINITION_PACKAGE');

/** Transitional internal contract; no private content is exported by the public HTTP API. */
export interface AssistantDefinitionPackage {
  readonly contractVersion: 1;
  createRequestPreparer(policy: InferenceContextPolicy): ModelRequestPreparer;
  resolveProfile(
    id: SabioRuntimeProfileId,
    historyLimits?: SabioCanonicalHistoryLimits,
  ): SabioRuntimeProfile;
  bindLibrary(library: CanonicalSabioLibraryPort): CanonicalSabioLibraryPort;
}
