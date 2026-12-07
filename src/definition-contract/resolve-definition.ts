import {
  DefinitionError,
  type AssistantDefinition,
  type DefinitionSelection,
  type ResolvedDefinition,
} from './assistant-definition';

export interface ExpectedDefinition {
  readonly packageId: string;
  readonly packageVersion: string;
  readonly allowDemo: boolean;
}

/** No imports, downloads, discovery, defaults, or silent demo fallback. */
export function resolveDefinition<TOptions, TProfile, TBindings>(
  definition: AssistantDefinition<TOptions, TProfile, TBindings> | undefined,
  expected: ExpectedDefinition,
  selection: DefinitionSelection<TOptions>,
): ResolvedDefinition<TProfile, TBindings> {
  if (definition === undefined) throw new DefinitionError('definition_required');
  if (definition.manifest.contractVersion !== 1) {
    throw new DefinitionError('definition_contract_incompatible');
  }
  if (
    definition.manifest.packageId !== expected.packageId ||
    definition.manifest.packageVersion !== expected.packageVersion
  ) {
    throw new DefinitionError('definition_package_mismatch');
  }
  if (definition.manifest.kind === 'demo' && !expected.allowDemo) {
    throw new DefinitionError('definition_demo_forbidden');
  }
  return definition.resolve(selection);
}
