import type * as DefinitionContract from '../../../definition-contract/compatibility/modules/inference/application/continuity-chapter-generator.port';
// Transitional typed ABI; implementation is supplied by the injected server definition.
import { getDefinitionBinding } from '../../../definition-contract/definition-bindings';
export const CONTINUITY_CHAPTER_GENERATOR: typeof DefinitionContract.CONTINUITY_CHAPTER_GENERATOR =
  getDefinitionBinding(
    'modules/inference/application/continuity-chapter-generator.port',
    'CONTINUITY_CHAPTER_GENERATOR',
  );
export const CONTINUITY_CHAPTER_GENERATOR_MODEL: typeof DefinitionContract.CONTINUITY_CHAPTER_GENERATOR_MODEL =
  getDefinitionBinding(
    'modules/inference/application/continuity-chapter-generator.port',
    'CONTINUITY_CHAPTER_GENERATOR_MODEL',
  );
export const CONTINUITY_CHAPTER_GENERATOR_MAX_OUTPUT_TOKENS: typeof DefinitionContract.CONTINUITY_CHAPTER_GENERATOR_MAX_OUTPUT_TOKENS =
  getDefinitionBinding(
    'modules/inference/application/continuity-chapter-generator.port',
    'CONTINUITY_CHAPTER_GENERATOR_MAX_OUTPUT_TOKENS',
  );
export const CONTINUITY_CHAPTER_INSTRUCTION: typeof DefinitionContract.CONTINUITY_CHAPTER_INSTRUCTION =
  getDefinitionBinding(
    'modules/inference/application/continuity-chapter-generator.port',
    'CONTINUITY_CHAPTER_INSTRUCTION',
  );
export const ContinuityChapterGenerationError: typeof DefinitionContract.ContinuityChapterGenerationError =
  getDefinitionBinding(
    'modules/inference/application/continuity-chapter-generator.port',
    'ContinuityChapterGenerationError',
  );
export type ContinuityChapterGenerationError = DefinitionContract.ContinuityChapterGenerationError;
export type {
  ContinuityChapterGeneratorTurn,
  ContinuityChapterGeneratorPort,
  ContinuityChapterGenerationFailureReason,
} from '../../../definition-contract/compatibility/modules/inference/application/continuity-chapter-generator.port';
