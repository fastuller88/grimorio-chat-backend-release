/** Server-side metadata. Never add these fields to provider requests. */
export interface DefinitionManifest {
  readonly contractVersion: 1;
  readonly packageId: string;
  readonly packageVersion: string;
  readonly kind: 'application' | 'demo';
}

export interface DefinitionSelection<TOptions> {
  readonly profileId: string;
  readonly options: TOptions;
}

/** Concrete integrations supply their existing types; this contract owns no persona schema. */
export interface ResolvedDefinition<TProfile, TBindings> {
  readonly profile: TProfile;
  readonly bindings: TBindings;
}

/** Trusted server code, not a sandbox or a user-uploaded plugin. */
export interface AssistantDefinition<TOptions, TProfile, TBindings> {
  readonly manifest: DefinitionManifest;
  resolve(selection: DefinitionSelection<TOptions>): ResolvedDefinition<TProfile, TBindings>;
}

export type DefinitionErrorCode =
  | 'definition_required'
  | 'definition_contract_incompatible'
  | 'definition_package_mismatch'
  | 'definition_demo_forbidden'
  | 'definition_profile_unknown';

/** Stable diagnostics intentionally exclude profile content and configuration values. */
export class DefinitionError extends Error {
  constructor(readonly code: DefinitionErrorCode) {
    super(code);
    this.name = 'DefinitionError';
  }
}
