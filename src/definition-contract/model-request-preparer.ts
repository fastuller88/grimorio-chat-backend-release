/** Definitions own concrete policy identifiers, input schemas and request composition. */
export interface DefinitionModelRequestPreparer<TInput, TRequest, TPolicy extends string> {
  readonly policy: TPolicy;
  prepare(input: TInput): TRequest;
}

/** Preserve receiver, input, result and failure identity; do not introduce defaults or caching. */
export function bindModelRequestPreparer<TInput, TRequest, TPolicy extends string>(
  definition: DefinitionModelRequestPreparer<TInput, TRequest, TPolicy>,
): DefinitionModelRequestPreparer<TInput, TRequest, TPolicy> {
  return Object.freeze({
    get policy(): TPolicy {
      return definition.policy;
    },
    prepare(input: TInput): TRequest {
      return definition.prepare(input);
    },
  });
}
