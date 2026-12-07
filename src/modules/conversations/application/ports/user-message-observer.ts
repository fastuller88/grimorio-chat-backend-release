import type { UserMessage } from '../../domain/user-message';

export const USER_MESSAGE_OBSERVER = Symbol('USER_MESSAGE_OBSERVER');

export type UserMessageObservationOutcome =
  | { readonly type: 'processed' | 'skipped' | 'ineligible' | 'semantic_terminal' }
  | {
      readonly type: 'terminal_failure';
      readonly code: 'refusal' | 'schema_invalid' | 'truncated' | 'configuration' | 'bad_request';
    }
  | {
      readonly type: 'transient_failure';
      readonly code: 'timeout' | 'rate_limited' | 'provider_unavailable' | 'transport';
    }
  | { readonly type: 'integrity_failure'; readonly code: 'message_missing' | 'scope_inconsistent' };

export interface UserMessageObserver {
  observe(
    message: UserMessage,
    options?: { readonly temporary?: boolean; readonly attemptKey?: string },
  ): Promise<UserMessageObservationOutcome>;
}

export class NoopUserMessageObserver implements UserMessageObserver {
  observe(): Promise<UserMessageObservationOutcome> {
    return Promise.resolve({ type: 'skipped' });
  }
}
