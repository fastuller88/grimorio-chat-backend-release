export declare const environmentNames: readonly ['development', 'test', 'production'];
export declare const identityModes: readonly ['disabled', 'development', 'bearer'];
export declare const curatorModes: readonly ['disabled', 'development'];
export declare const inferenceModes: readonly ['deterministic', 'openai'];
export declare const sabioRuntimeProfileIds: readonly [
  'sabio-restored-v1',
  'sabio-canonical-library-v1',
  'sabio-organism-v1',
  'sabio-deterministic-test-v1',
];
export declare const temporaryMediaModes: readonly ['disabled', 'fake', 'openai'];
export declare const inferenceContextPolicies: readonly [
  'conversation-context-v1',
  'context-convivencia-policy',
];
export declare const memoryEvolutionModes: readonly ['off', 'shadow', 'candidate_write'];
export declare const memoryEvolutionCurators: readonly ['disabled', 'fake', 'openai'];
export declare const memoryEvolutionDeliveries: readonly ['direct', 'outbox'];
export declare const memoryEvolutionPilotProfiles: readonly ['none', 'memory-shadow-pilot-v1'];
export type EnvironmentName = (typeof environmentNames)[number];
export type IdentityMode = (typeof identityModes)[number];
export type CuratorMode = (typeof curatorModes)[number];
export type InferenceMode = (typeof inferenceModes)[number];
export type SabioRuntimeProfileId = (typeof sabioRuntimeProfileIds)[number];
export type TemporaryMediaMode = (typeof temporaryMediaModes)[number];
export type InferenceContextPolicy = (typeof inferenceContextPolicies)[number];
export type MemoryEvolutionMode = (typeof memoryEvolutionModes)[number];
export type MemoryEvolutionCurator = (typeof memoryEvolutionCurators)[number];
export type MemoryEvolutionDelivery = (typeof memoryEvolutionDeliveries)[number];
export type MemoryEvolutionPilotProfile = (typeof memoryEvolutionPilotProfiles)[number];
export interface Environment {
  NODE_ENV: EnvironmentName;
  PORT: number;
  CORS_ALLOWED_ORIGINS: string[];
  MONGODB_URI: string;
  LOG_LEVEL: string;
  SWAGGER_ENABLED: boolean;
  IDENTITY_MODE: IdentityMode;
  CLERK_SECRET_KEY?: string;
  CLERK_JWT_KEY?: string;
  CURATOR_MODE: CuratorMode;
  SABIO_RUNTIME_PROFILE: SabioRuntimeProfileId;
  SABIO_CANONICAL_LIBRARY_BETA_ENABLED: boolean;
  SABIO_CANONICAL_HISTORY_MAX_MESSAGES: number;
  SABIO_CANONICAL_HISTORY_MAX_ESTIMATED_TOKENS: number;
  INFERENCE_MODE: InferenceMode;
  INFERENCE_CONTEXT_POLICY: InferenceContextPolicy;
  OSTAR_CONTEXT_CANDIDATE_ENABLED: boolean;
  OSTAR_SELECTOR_PRIMARY_MODEL: string;
  OSTAR_SELECTOR_FALLBACK_MODEL: string;
  OPENAI_API_KEY?: string;
  OPENAI_MODEL: string;
  OPENAI_ALLOWED_MODELS: string[];
  OPENAI_TIMEOUT_MS: number;
  OPENAI_MAX_RETRIES: number;
  OPENAI_MAX_OUTPUT_TOKENS: number;
  TEMPORARY_MEDIA_MODE: TemporaryMediaMode;
  OPENAI_TRANSCRIPTION_MODEL: string;
  OPENAI_VISION_MODEL: string;
  TEMPORARY_MEDIA_RESULT_RETENTION_MS: number;
  MEMORY_EVOLUTION_MODE: MemoryEvolutionMode;
  MEMORY_EVOLUTION_CURATOR: MemoryEvolutionCurator;
  MEMORY_EVOLUTION_OBSERVATION_SCOPE_HASHES: string[];
  MEMORY_EVOLUTION_WRITE_SCOPE_HASHES: string[];
  MEMORY_EVOLUTION_DELIVERY: MemoryEvolutionDelivery;
  MEMORY_EVOLUTION_PILOT_PROFILE: MemoryEvolutionPilotProfile;
  MEMORY_EVOLUTION_OUTBOX_CONCURRENCY: number;
  MEMORY_EVOLUTION_OUTBOX_LEASE_MS: number;
  MEMORY_EVOLUTION_OUTBOX_POLL_MS: number;
  MEMORY_EVOLUTION_OUTBOX_MAX_ATTEMPTS: number;
  MEMORY_EVOLUTION_OUTBOX_COMPLETED_RETENTION_MS: number;
  MEMORY_EVOLUTION_OUTBOX_DEAD_LETTER_RETENTION_MS: number;
  MEMORY_EVOLUTION_BUDGET_REQUESTS: number;
  MEMORY_EVOLUTION_BUDGET_INPUT_TOKENS: number;
  MEMORY_EVOLUTION_BUDGET_OUTPUT_TOKENS: number;
  MEMORY_EVOLUTION_BUDGET_COST_MICROUNITS: number;
  MEMORY_EVOLUTION_BREAKER_FAILURE_THRESHOLD: number;
  MEMORY_EVOLUTION_BREAKER_WINDOW_MS: number;
  MEMORY_EVOLUTION_BREAKER_COOLDOWN_MS: number;
  MEMORY_EVOLUTION_BREAKER_HALF_OPEN_PROBES: number;
}
