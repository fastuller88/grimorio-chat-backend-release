import type {
  OstarContextCommand,
  OstarContextRecord,
  OstarResponseMode,
} from './ostar-context-contracts';
export declare const OSTAR_RESPONSE_MODE_GUIDANCE: Readonly<{
  identity_presence: string;
  shared_project_construction: string;
}>;
export declare function classifyOstarResponseMode(
  command: OstarContextCommand,
  selected: readonly OstarContextRecord[],
): OstarResponseMode;
