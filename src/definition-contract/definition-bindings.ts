/** Trusted server composition only; never accept definition bindings from HTTP clients. */
export type DefinitionBindings = Readonly<Record<string, Readonly<Record<string, unknown>>>>;
let bindings: DefinitionBindings | undefined;

export function installDefinitionBindings(value: DefinitionBindings): void {
  if (bindings !== undefined) throw new Error('definition_already_installed');
  bindings = Object.freeze({ ...value });
}

/** Typed compatibility shims resolve exact exported values, without wrapping behavior. */
export function getDefinitionBinding<T>(moduleId: string, exportName: string): T {
  if (bindings === undefined) throw new Error('definition_required');
  if (!Object.hasOwn(bindings, moduleId)) throw new Error('definition_binding_missing');
  const module = bindings[moduleId];
  if (module === undefined || !Object.hasOwn(module, exportName)) {
    throw new Error('definition_binding_missing');
  }
  return module[exportName] as T;
}
