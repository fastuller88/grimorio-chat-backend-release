import type * as DefinitionContract from '../../../definition-contract/compatibility/modules/inference/application/language-model.port';
// Transitional typed ABI; implementation is supplied by the injected server definition.
import { getDefinitionBinding } from '../../../definition-contract/definition-bindings';
export const LANGUAGE_MODEL_PORT: typeof DefinitionContract.LANGUAGE_MODEL_PORT =
  getDefinitionBinding('modules/inference/application/language-model.port', 'LANGUAGE_MODEL_PORT');
export const LANGUAGE_MODEL_CATALOG: typeof DefinitionContract.LANGUAGE_MODEL_CATALOG =
  getDefinitionBinding(
    'modules/inference/application/language-model.port',
    'LANGUAGE_MODEL_CATALOG',
  );
export type {
  LanguageModelMode,
  LanguageModelSelection,
  LanguageModelCatalogSnapshot,
  LanguageModelCatalog,
  LanguageModelInput,
  ResolvedInputImage,
  LanguageModelRequest,
  LanguageModelErrorCode,
  LanguageModelCompletionMetadata,
  LanguageModelStreamEvent,
  LanguageModelPort,
} from '../../../definition-contract/compatibility/modules/inference/application/language-model.port';
export {
  LanguageModelError,
  LanguageModelSelectionError,
} from '../../../definition-contract/language-model-transport';
