import { bindModelRequestPreparer } from '../../definition-contract/model-request-preparer';
import {
  ConfiguredModelRequestPreparer,
  type InferenceContextPolicy,
} from '../../modules/inference/application/model-request-preparer';
import type { CanonicalSabioLibraryPort } from '../../modules/grimorio/application/ports/canonical-sabio-library.port';
import { resolveSabioRuntimeProfile } from '../../modules/inference/application/sabio-runtime-profile';
import type { AssistantDefinitionPackage } from '../application/assistant-definition-package';

/** Compatibility facade: profile implementations are supplied by the private definition package. */
export const bundledAssistantDefinition: AssistantDefinitionPackage = Object.freeze({
  contractVersion: 1 as const,
  resolveProfile: resolveSabioRuntimeProfile,
  createRequestPreparer(policy: InferenceContextPolicy) {
    return bindModelRequestPreparer(new ConfiguredModelRequestPreparer(policy));
  },
  bindLibrary(library: CanonicalSabioLibraryPort): CanonicalSabioLibraryPort {
    return Object.freeze({
      load: () => library.load(),
      loadOrganism: () => library.loadOrganism(),
    });
  },
});
