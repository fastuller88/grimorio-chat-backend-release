import type {
  OstarContextCommand,
  OstarContextPlan,
  OstarOrdinaryContextSelector,
} from './ostar-context-contracts';
export { serializeOstarContextPlan } from './assemble-ostar-context-plan';
export { filterOstarContextCandidates } from './filter-ostar-context-candidates';
export { StaticOstarOrdinaryContextSelector } from './handle-ostar-context-route';
export { routeOstarContextCommand } from './route-ostar-context-command';
export declare function prepareOstarContext(
  command: OstarContextCommand,
  selector: OstarOrdinaryContextSelector,
): Promise<OstarContextPlan>;
