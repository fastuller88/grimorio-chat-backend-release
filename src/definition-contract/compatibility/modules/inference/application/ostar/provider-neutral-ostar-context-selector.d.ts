import type { ContextSelectorPort } from './context-selector.port';
import type {
  OstarOrdinaryContextSelector,
  OstarOrdinarySelectorInput,
  OstarOrdinarySelectorResult,
} from './ostar-context-contracts';
export declare class ProviderNeutralOstarContextSelector implements OstarOrdinaryContextSelector {
  private readonly primary;
  private readonly fallback;
  private readonly primaryModel;
  private readonly fallbackModel;
  private readonly retryInvalidSelection;
  readonly descriptor: OstarOrdinaryContextSelector['descriptor'];
  constructor(
    primary: ContextSelectorPort,
    fallback: ContextSelectorPort,
    primaryModel?: string,
    fallbackModel?: string,
    retryInvalidSelection?: boolean,
  );
  select(input: OstarOrdinarySelectorInput): Promise<OstarOrdinarySelectorResult>;
}
export declare const OSTAR_SELECTOR_MODELS: Readonly<{
  primary: 'gpt-5.4-nano';
  fallback: 'gpt-5.4-mini';
}>;
