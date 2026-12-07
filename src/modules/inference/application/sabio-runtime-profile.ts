import type * as DefinitionContract from '../../../definition-contract/compatibility/modules/inference/application/sabio-runtime-profile';
// Transitional typed ABI; implementation is supplied by the injected server definition.
import { getDefinitionBinding } from '../../../definition-contract/definition-bindings';
export const sabioRuntimeProfileIds: typeof DefinitionContract.sabioRuntimeProfileIds =
  getDefinitionBinding(
    'modules/inference/application/sabio-runtime-profile',
    'sabioRuntimeProfileIds',
  );
export const SABIO_RUNTIME_PROFILE: typeof DefinitionContract.SABIO_RUNTIME_PROFILE =
  getDefinitionBinding(
    'modules/inference/application/sabio-runtime-profile',
    'SABIO_RUNTIME_PROFILE',
  );
export const resolveSabioRuntimeProfile: typeof DefinitionContract.resolveSabioRuntimeProfile =
  getDefinitionBinding(
    'modules/inference/application/sabio-runtime-profile',
    'resolveSabioRuntimeProfile',
  );
export type {
  SabioRuntimeProfileId,
  SabioCanonicalHistoryLimits,
  SabioRuntimeProfile,
} from '../../../definition-contract/compatibility/modules/inference/application/sabio-runtime-profile';
