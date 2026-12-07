import type * as DefinitionContract from '../../../../definition-contract/compatibility/modules/memory/evolution/application/memory-curator-request';
// Transitional typed ABI; implementation is supplied by the injected server definition.
import { getDefinitionBinding } from '../../../../definition-contract/definition-bindings';
export const MEMORY_CURATOR_CONTRACT_VERSION: typeof DefinitionContract.MEMORY_CURATOR_CONTRACT_VERSION =
  getDefinitionBinding(
    'modules/memory/evolution/application/memory-curator-request',
    'MEMORY_CURATOR_CONTRACT_VERSION',
  );
export const MEMORY_CURATOR_PROMPT_VERSION: typeof DefinitionContract.MEMORY_CURATOR_PROMPT_VERSION =
  getDefinitionBinding(
    'modules/memory/evolution/application/memory-curator-request',
    'MEMORY_CURATOR_PROMPT_VERSION',
  );
export const MEMORY_CURATOR_PROVIDER_REQUEST_VERSION: typeof DefinitionContract.MEMORY_CURATOR_PROVIDER_REQUEST_VERSION =
  getDefinitionBinding(
    'modules/memory/evolution/application/memory-curator-request',
    'MEMORY_CURATOR_PROVIDER_REQUEST_VERSION',
  );
export const MEMORY_CURATOR_PROMPT: typeof DefinitionContract.MEMORY_CURATOR_PROMPT =
  getDefinitionBinding(
    'modules/memory/evolution/application/memory-curator-request',
    'MEMORY_CURATOR_PROMPT',
  );
export const MEMORY_CURATOR_PROMPT_HASH: typeof DefinitionContract.MEMORY_CURATOR_PROMPT_HASH =
  getDefinitionBinding(
    'modules/memory/evolution/application/memory-curator-request',
    'MEMORY_CURATOR_PROMPT_HASH',
  );
export const memoryCuratorResultJsonSchema: typeof DefinitionContract.memoryCuratorResultJsonSchema =
  getDefinitionBinding(
    'modules/memory/evolution/application/memory-curator-request',
    'memoryCuratorResultJsonSchema',
  );
export const MEMORY_CURATOR_PROVIDER_SCHEMA_HASH: typeof DefinitionContract.MEMORY_CURATOR_PROVIDER_SCHEMA_HASH =
  getDefinitionBinding(
    'modules/memory/evolution/application/memory-curator-request',
    'MEMORY_CURATOR_PROVIDER_SCHEMA_HASH',
  );
export const buildMemoryCuratorProviderRequest: typeof DefinitionContract.buildMemoryCuratorProviderRequest =
  getDefinitionBinding(
    'modules/memory/evolution/application/memory-curator-request',
    'buildMemoryCuratorProviderRequest',
  );
export const estimateMemoryCuratorProviderInputTokens: typeof DefinitionContract.estimateMemoryCuratorProviderInputTokens =
  getDefinitionBinding(
    'modules/memory/evolution/application/memory-curator-request',
    'estimateMemoryCuratorProviderInputTokens',
  );
export const canonicalJson: typeof DefinitionContract.canonicalJson = getDefinitionBinding(
  'modules/memory/evolution/application/memory-curator-request',
  'canonicalJson',
);
export type {
  MemoryCuratorProviderRequest,
  MemoryCuratorProviderInputTokenEstimate,
} from '../../../../definition-contract/compatibility/modules/memory/evolution/application/memory-curator-request';
