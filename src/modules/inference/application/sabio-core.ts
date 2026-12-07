import type * as DefinitionContract from '../../../definition-contract/compatibility/modules/inference/application/sabio-core';
// Transitional typed ABI; implementation is supplied by the injected server definition.
import { getDefinitionBinding } from '../../../definition-contract/definition-bindings';
export const SABIO_CORE_ID: typeof DefinitionContract.SABIO_CORE_ID = getDefinitionBinding(
  'modules/inference/application/sabio-core',
  'SABIO_CORE_ID',
);
export const SABIO_CORE_VERSION: typeof DefinitionContract.SABIO_CORE_VERSION =
  getDefinitionBinding('modules/inference/application/sabio-core', 'SABIO_CORE_VERSION');
export const SABIO_CORE_SOURCE_RELEASE: typeof DefinitionContract.SABIO_CORE_SOURCE_RELEASE =
  getDefinitionBinding('modules/inference/application/sabio-core', 'SABIO_CORE_SOURCE_RELEASE');
export const SABIO_CORE_SOURCE_DOCUMENTS: typeof DefinitionContract.SABIO_CORE_SOURCE_DOCUMENTS =
  getDefinitionBinding('modules/inference/application/sabio-core', 'SABIO_CORE_SOURCE_DOCUMENTS');
export const SABIO_CORE_INSTRUCTIONS: typeof DefinitionContract.SABIO_CORE_INSTRUCTIONS =
  getDefinitionBinding('modules/inference/application/sabio-core', 'SABIO_CORE_INSTRUCTIONS');
export const SABIO_CORE_CONTENT_HASH: typeof DefinitionContract.SABIO_CORE_CONTENT_HASH =
  getDefinitionBinding('modules/inference/application/sabio-core', 'SABIO_CORE_CONTENT_HASH');
