import type * as DefinitionContract from '../../../definition-contract/compatibility/modules/inference/application/continuity-note-context';
// Transitional typed ABI; implementation is supplied by the injected server definition.
import { getDefinitionBinding } from '../../../definition-contract/definition-bindings';
export const CONTINUITY_NOTE_MAX_CHARACTERS: typeof DefinitionContract.CONTINUITY_NOTE_MAX_CHARACTERS =
  getDefinitionBinding(
    'modules/inference/application/continuity-note-context',
    'CONTINUITY_NOTE_MAX_CHARACTERS',
  );
export const createContinuityNoteContext: typeof DefinitionContract.createContinuityNoteContext =
  getDefinitionBinding(
    'modules/inference/application/continuity-note-context',
    'createContinuityNoteContext',
  );
export const validateContinuityNoteContext: typeof DefinitionContract.validateContinuityNoteContext =
  getDefinitionBinding(
    'modules/inference/application/continuity-note-context',
    'validateContinuityNoteContext',
  );
export type { ContinuityNoteContext } from '../../../definition-contract/compatibility/modules/inference/application/continuity-note-context';
