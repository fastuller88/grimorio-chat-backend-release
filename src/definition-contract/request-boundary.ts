/** A concrete binding can retain its existing SDK request and options types unchanged. */
export interface PreparedProviderCall<TRequest, TOptions> {
  readonly request: TRequest;
  readonly options: TOptions;
}

export interface RequestBinding<TInput, TRequest, TOptions> {
  prepare(input: TInput): PreparedProviderCall<TRequest, TOptions>;
}

export interface ProviderExecutor<TRequest, TOptions, TResult> {
  execute(request: TRequest, options: TOptions): Promise<TResult>;
}

/** Forward exact objects: no cloning, serialization, trimming, defaults, or metadata injection. */
export function executeDefinitionRequest<TInput, TRequest, TOptions, TResult>(
  binding: RequestBinding<TInput, TRequest, TOptions>,
  input: TInput,
  provider: ProviderExecutor<TRequest, TOptions, TResult>,
): Promise<TResult> {
  const prepared = binding.prepare(input);
  return provider.execute(prepared.request, prepared.options);
}
