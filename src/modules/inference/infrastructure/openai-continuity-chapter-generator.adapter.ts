import type * as DefinitionContract from '../../../definition-contract/compatibility/modules/inference/infrastructure/openai-continuity-chapter-generator.adapter';
// Transitional typed ABI; implementation is supplied by the injected server definition.
import { getDefinitionBinding } from '../../../definition-contract/definition-bindings';
export const OpenAIContinuityChapterGeneratorAdapter: typeof DefinitionContract.OpenAIContinuityChapterGeneratorAdapter =
  getDefinitionBinding(
    'modules/inference/infrastructure/openai-continuity-chapter-generator.adapter',
    'OpenAIContinuityChapterGeneratorAdapter',
  );
export type OpenAIContinuityChapterGeneratorAdapter =
  DefinitionContract.OpenAIContinuityChapterGeneratorAdapter;
export const UnavailableContinuityChapterGenerator: typeof DefinitionContract.UnavailableContinuityChapterGenerator =
  getDefinitionBinding(
    'modules/inference/infrastructure/openai-continuity-chapter-generator.adapter',
    'UnavailableContinuityChapterGenerator',
  );
export type UnavailableContinuityChapterGenerator =
  DefinitionContract.UnavailableContinuityChapterGenerator;
export type {
  OpenAIContinuityChapterResponse,
  OpenAIContinuityChapterResponsesClient,
} from '../../../definition-contract/compatibility/modules/inference/infrastructure/openai-continuity-chapter-generator.adapter';
