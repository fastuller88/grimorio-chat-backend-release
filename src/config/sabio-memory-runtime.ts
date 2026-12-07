import type * as DefinitionContract from '../definition-contract/compatibility/config/sabio-memory-runtime';
// Transitional typed ABI; implementation is supplied by the injected server definition.
import { getDefinitionBinding } from '../definition-contract/definition-bindings';
export const createSabioMemoryRuntimeDefinition: typeof DefinitionContract.createSabioMemoryRuntimeDefinition =
  getDefinitionBinding('config/sabio-memory-runtime', 'createSabioMemoryRuntimeDefinition');
export const resolveEffectiveSabioMemoryRuntime: typeof DefinitionContract.resolveEffectiveSabioMemoryRuntime =
  getDefinitionBinding('config/sabio-memory-runtime', 'resolveEffectiveSabioMemoryRuntime');
export const intersectSabioMemoryScopeHashes: typeof DefinitionContract.intersectSabioMemoryScopeHashes =
  getDefinitionBinding('config/sabio-memory-runtime', 'intersectSabioMemoryScopeHashes');
export type {
  SabioMemoryRuntimeDefinition,
  EffectiveSabioMemoryRuntime,
} from '../definition-contract/compatibility/config/sabio-memory-runtime';
