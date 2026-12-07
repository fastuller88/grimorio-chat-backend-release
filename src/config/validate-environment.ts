import { plainToInstance } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUrl,
  Matches,
  Max,
  Min,
  validateSync,
} from 'class-validator';

import type {
  CuratorMode,
  Environment,
  EnvironmentName,
  IdentityMode,
  InferenceContextPolicy,
  InferenceMode,
  SabioRuntimeProfileId,
  TemporaryMediaMode,
  MemoryEvolutionMode,
  MemoryEvolutionCurator,
  MemoryEvolutionDelivery,
  MemoryEvolutionPilotProfile,
} from './environment';
import {
  curatorModes,
  environmentNames,
  identityModes,
  inferenceContextPolicies,
  inferenceModes,
  sabioRuntimeProfileIds,
  temporaryMediaModes,
  memoryEvolutionModes,
  memoryEvolutionCurators,
  memoryEvolutionDeliveries,
  memoryEvolutionPilotProfiles,
} from './environment';

class EnvironmentVariables implements Environment {
  @IsIn(environmentNames)
  NODE_ENV: EnvironmentName = 'development';

  @IsInt()
  @Min(1)
  @Max(65535)
  PORT = 3000;

  @IsArray()
  @ArrayMaxSize(20)
  @IsString({ each: true })
  @IsUrl(
    { require_tld: false, protocols: ['http', 'https'], require_protocol: true },
    { each: true },
  )
  CORS_ALLOWED_ORIGINS: string[] = [];

  @IsUrl({ require_tld: false, protocols: ['mongodb', 'mongodb+srv'], require_protocol: true })
  MONGODB_URI!: string;

  @IsString()
  @IsNotEmpty()
  LOG_LEVEL = 'info';

  @IsBoolean()
  SWAGGER_ENABLED = false;

  @IsIn(identityModes)
  IDENTITY_MODE: IdentityMode = 'disabled';

  @IsOptional()
  @IsString()
  @IsNotEmpty()
  CLERK_SECRET_KEY?: string;

  @IsOptional()
  @IsString()
  @IsNotEmpty()
  CLERK_JWT_KEY?: string;

  @IsIn(curatorModes)
  CURATOR_MODE: CuratorMode = 'disabled';

  @IsIn(inferenceModes)
  INFERENCE_MODE: InferenceMode = 'deterministic';

  @IsIn(sabioRuntimeProfileIds)
  SABIO_RUNTIME_PROFILE: SabioRuntimeProfileId = 'sabio-deterministic-test-v1';

  @IsBoolean()
  SABIO_CANONICAL_LIBRARY_BETA_ENABLED = false;

  @IsInt()
  @Min(2)
  @Max(500)
  SABIO_CANONICAL_HISTORY_MAX_MESSAGES = 300;

  @IsInt()
  @Min(100)
  @Max(32_000)
  SABIO_CANONICAL_HISTORY_MAX_ESTIMATED_TOKENS = 24_000;

  @IsIn(inferenceContextPolicies)
  INFERENCE_CONTEXT_POLICY: InferenceContextPolicy = 'conversation-context-v1';

  @IsBoolean()
  OSTAR_CONTEXT_CANDIDATE_ENABLED = false;

  @IsIn(['gpt-5.4-nano'])
  OSTAR_SELECTOR_PRIMARY_MODEL = 'gpt-5.4-nano';

  @IsIn(['gpt-5.4-mini'])
  OSTAR_SELECTOR_FALLBACK_MODEL = 'gpt-5.4-mini';

  @IsOptional()
  @IsString()
  @IsNotEmpty()
  OPENAI_API_KEY?: string;

  @IsString()
  @IsNotEmpty()
  OPENAI_MODEL = 'gpt-5.6-luna';

  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(20)
  @IsString({ each: true })
  @Matches(/^[A-Za-z0-9._-]{1,128}$/u, { each: true })
  OPENAI_ALLOWED_MODELS = [
    'gpt-5.6-luna',
    'gpt-5.6-terra',
    'gpt-5.6-sol',
    'gpt-5-mini',
    'gpt-5-nano',
  ];

  @IsInt()
  @Min(1_000)
  @Max(600_000)
  OPENAI_TIMEOUT_MS = 60_000;

  @IsInt()
  @Min(0)
  @Max(5)
  OPENAI_MAX_RETRIES = 2;

  @IsInt()
  @Min(1)
  @Max(131_072)
  OPENAI_MAX_OUTPUT_TOKENS = 4_096;

  @IsIn(temporaryMediaModes)
  TEMPORARY_MEDIA_MODE: TemporaryMediaMode = 'disabled';

  @Matches(/^[A-Za-z0-9._-]{1,128}$/u)
  OPENAI_TRANSCRIPTION_MODEL = 'gpt-transcribe';

  @Matches(/^[A-Za-z0-9._-]{1,128}$/u)
  OPENAI_VISION_MODEL = 'gpt-5-mini';

  @IsInt()
  @Min(60_000)
  @Max(86_400_000)
  TEMPORARY_MEDIA_RESULT_RETENTION_MS = 900_000;

  @IsIn(memoryEvolutionModes)
  MEMORY_EVOLUTION_MODE: MemoryEvolutionMode = 'shadow';

  @IsIn(memoryEvolutionCurators)
  MEMORY_EVOLUTION_CURATOR: MemoryEvolutionCurator = 'disabled';

  @IsArray()
  @ArrayMaxSize(100)
  @Matches(/^[a-f0-9]{64}$/u, { each: true })
  MEMORY_EVOLUTION_OBSERVATION_SCOPE_HASHES: string[] = [];

  @IsArray()
  @ArrayMaxSize(100)
  @Matches(/^[a-f0-9]{64}$/u, { each: true })
  MEMORY_EVOLUTION_WRITE_SCOPE_HASHES: string[] = [];

  @IsIn(memoryEvolutionDeliveries)
  MEMORY_EVOLUTION_DELIVERY: MemoryEvolutionDelivery = 'direct';

  @IsIn(memoryEvolutionPilotProfiles)
  MEMORY_EVOLUTION_PILOT_PROFILE: MemoryEvolutionPilotProfile = 'none';

  @IsInt()
  @Min(1)
  @Max(4)
  MEMORY_EVOLUTION_OUTBOX_CONCURRENCY = 1;

  @IsInt()
  @Min(1_000)
  @Max(300_000)
  MEMORY_EVOLUTION_OUTBOX_LEASE_MS = 30_000;

  @IsInt()
  @Min(100)
  @Max(60_000)
  MEMORY_EVOLUTION_OUTBOX_POLL_MS = 1_000;

  @IsInt()
  @Min(1)
  @Max(5)
  MEMORY_EVOLUTION_OUTBOX_MAX_ATTEMPTS = 3;

  @IsInt() @Min(0) MEMORY_EVOLUTION_OUTBOX_COMPLETED_RETENTION_MS = 0;
  @IsInt() @Min(0) MEMORY_EVOLUTION_OUTBOX_DEAD_LETTER_RETENTION_MS = 0;
  @IsInt() @Min(0) MEMORY_EVOLUTION_BUDGET_REQUESTS = 0;
  @IsInt() @Min(0) MEMORY_EVOLUTION_BUDGET_INPUT_TOKENS = 0;
  @IsInt() @Min(0) MEMORY_EVOLUTION_BUDGET_OUTPUT_TOKENS = 0;
  @IsInt() @Min(0) MEMORY_EVOLUTION_BUDGET_COST_MICROUNITS = 0;
  @IsInt() @Min(0) MEMORY_EVOLUTION_BREAKER_FAILURE_THRESHOLD = 0;
  @IsInt() @Min(0) MEMORY_EVOLUTION_BREAKER_WINDOW_MS = 0;
  @IsInt() @Min(0) MEMORY_EVOLUTION_BREAKER_COOLDOWN_MS = 0;
  @IsInt() @Min(0) MEMORY_EVOLUTION_BREAKER_HALF_OPEN_PROBES = 0;
}

export function validateEnvironment(raw: Record<string, unknown>): Environment {
  const pilotProfile = raw.MEMORY_EVOLUTION_PILOT_PROFILE ?? 'none';
  const values = {
    ...raw,
    SABIO_RUNTIME_PROFILE:
      raw.SABIO_RUNTIME_PROFILE ??
      (raw.INFERENCE_MODE === 'openai' ? 'sabio-restored-v1' : 'sabio-deterministic-test-v1'),
    SABIO_CANONICAL_LIBRARY_BETA_ENABLED:
      raw.SABIO_CANONICAL_LIBRARY_BETA_ENABLED === 'true' ||
      raw.SABIO_CANONICAL_LIBRARY_BETA_ENABLED === true,
    SABIO_CANONICAL_HISTORY_MAX_MESSAGES:
      raw.SABIO_CANONICAL_HISTORY_MAX_MESSAGES === undefined
        ? 300
        : Number(raw.SABIO_CANONICAL_HISTORY_MAX_MESSAGES),
    SABIO_CANONICAL_HISTORY_MAX_ESTIMATED_TOKENS:
      raw.SABIO_CANONICAL_HISTORY_MAX_ESTIMATED_TOKENS === undefined
        ? 24_000
        : Number(raw.SABIO_CANONICAL_HISTORY_MAX_ESTIMATED_TOKENS),
    INFERENCE_CONTEXT_POLICY: raw.INFERENCE_CONTEXT_POLICY ?? defaultInferenceContextPolicy(),
    OSTAR_CONTEXT_CANDIDATE_ENABLED:
      raw.OSTAR_CONTEXT_CANDIDATE_ENABLED === 'true' ||
      raw.OSTAR_CONTEXT_CANDIDATE_ENABLED === true,
    MEMORY_EVOLUTION_MODE: raw.MEMORY_EVOLUTION_MODE ?? defaultMemoryEvolutionMode(raw.NODE_ENV),
    MEMORY_EVOLUTION_CURATOR: raw.MEMORY_EVOLUTION_CURATOR ?? 'disabled',
    MEMORY_EVOLUTION_OBSERVATION_SCOPE_HASHES: parseScopeHashes(
      raw.MEMORY_EVOLUTION_OBSERVATION_SCOPE_HASHES,
    ),
    MEMORY_EVOLUTION_WRITE_SCOPE_HASHES: parseScopeHashes(raw.MEMORY_EVOLUTION_WRITE_SCOPE_HASHES),
    MEMORY_EVOLUTION_DELIVERY: raw.MEMORY_EVOLUTION_DELIVERY ?? 'direct',
    MEMORY_EVOLUTION_PILOT_PROFILE: pilotProfile,
    MEMORY_EVOLUTION_OUTBOX_CONCURRENCY:
      raw.MEMORY_EVOLUTION_OUTBOX_CONCURRENCY === undefined
        ? 1
        : Number(raw.MEMORY_EVOLUTION_OUTBOX_CONCURRENCY),
    MEMORY_EVOLUTION_OUTBOX_LEASE_MS:
      raw.MEMORY_EVOLUTION_OUTBOX_LEASE_MS === undefined
        ? 30_000
        : Number(raw.MEMORY_EVOLUTION_OUTBOX_LEASE_MS),
    MEMORY_EVOLUTION_OUTBOX_POLL_MS:
      raw.MEMORY_EVOLUTION_OUTBOX_POLL_MS === undefined
        ? 1_000
        : Number(raw.MEMORY_EVOLUTION_OUTBOX_POLL_MS),
    MEMORY_EVOLUTION_OUTBOX_MAX_ATTEMPTS:
      raw.MEMORY_EVOLUTION_OUTBOX_MAX_ATTEMPTS === undefined
        ? 3
        : Number(raw.MEMORY_EVOLUTION_OUTBOX_MAX_ATTEMPTS),
    ...numericPilotSafetyValues(raw, pilotProfile),
    PORT: raw.PORT === undefined ? 3000 : Number(raw.PORT),
    CORS_ALLOWED_ORIGINS: parseCorsAllowedOrigins(raw.CORS_ALLOWED_ORIGINS),
    SWAGGER_ENABLED: raw.SWAGGER_ENABLED === 'true' || raw.SWAGGER_ENABLED === true,
    OPENAI_ALLOWED_MODELS: parseAllowedModels(raw.OPENAI_ALLOWED_MODELS),
    OPENAI_TIMEOUT_MS: raw.OPENAI_TIMEOUT_MS === undefined ? 60_000 : Number(raw.OPENAI_TIMEOUT_MS),
    OPENAI_MAX_RETRIES: raw.OPENAI_MAX_RETRIES === undefined ? 2 : Number(raw.OPENAI_MAX_RETRIES),
    OPENAI_MAX_OUTPUT_TOKENS:
      raw.OPENAI_MAX_OUTPUT_TOKENS === undefined ? 4_096 : Number(raw.OPENAI_MAX_OUTPUT_TOKENS),
    TEMPORARY_MEDIA_MODE: raw.TEMPORARY_MEDIA_MODE ?? defaultTemporaryMediaMode(raw.NODE_ENV),
    TEMPORARY_MEDIA_RESULT_RETENTION_MS:
      raw.TEMPORARY_MEDIA_RESULT_RETENTION_MS === undefined
        ? 900_000
        : Number(raw.TEMPORARY_MEDIA_RESULT_RETENTION_MS),
  };
  const environment = plainToInstance(EnvironmentVariables, values, {
    enableImplicitConversion: false,
    exposeDefaultValues: true,
  });
  const errors = validateSync(environment, {
    skipMissingProperties: false,
    whitelist: true,
    forbidNonWhitelisted: false,
  });

  if (errors.length > 0) {
    const fields = errors
      .map((error) => error.property)
      .sort()
      .join(', ');
    throw new Error(`Invalid environment configuration: ${fields}`);
  }

  if (!environment.CORS_ALLOWED_ORIGINS.every(isExactHttpOrigin)) {
    throw new Error('Invalid environment configuration: CORS_ALLOWED_ORIGINS');
  }

  if (environment.NODE_ENV === 'production' && environment.IDENTITY_MODE === 'development') {
    throw new Error('Invalid environment configuration: IDENTITY_MODE');
  }

  if (environment.NODE_ENV === 'production' && environment.MEMORY_EVOLUTION_MODE !== 'off') {
    throw new Error('Invalid environment configuration: MEMORY_EVOLUTION_MODE');
  }
  if (
    environment.NODE_ENV === 'production' &&
    environment.MEMORY_EVOLUTION_PILOT_PROFILE !== 'none'
  ) {
    throw new Error('Invalid environment configuration: MEMORY_EVOLUTION_PILOT_PROFILE');
  }

  if (
    environment.MEMORY_EVOLUTION_MODE === 'candidate_write' &&
    environment.NODE_ENV !== 'development'
  ) {
    throw new Error('Invalid environment configuration: MEMORY_EVOLUTION_MODE');
  }

  if (environment.MEMORY_EVOLUTION_CURATOR === 'fake' && environment.NODE_ENV !== 'test') {
    throw new Error('Invalid environment configuration: MEMORY_EVOLUTION_CURATOR');
  }

  if (
    environment.MEMORY_EVOLUTION_CURATOR === 'openai' &&
    (environment.NODE_ENV !== 'development' ||
      (environment.MEMORY_EVOLUTION_MODE !== 'shadow' &&
        environment.MEMORY_EVOLUTION_MODE !== 'candidate_write'))
  ) {
    throw new Error('Invalid environment configuration: MEMORY_EVOLUTION_CURATOR');
  }

  if (
    environment.NODE_ENV === 'production' &&
    environment.MEMORY_EVOLUTION_CURATOR !== 'disabled'
  ) {
    throw new Error('Invalid environment configuration: MEMORY_EVOLUTION_CURATOR');
  }

  if (environment.MEMORY_EVOLUTION_CURATOR === 'openai') {
    const apiKey = environment.OPENAI_API_KEY;
    if (apiKey === undefined || apiKey.trim().length === 0 || isPlaceholder(apiKey)) {
      throw new Error('Invalid environment configuration: OPENAI_API_KEY');
    }
  }

  if (
    environment.MEMORY_EVOLUTION_CURATOR === 'openai' &&
    environment.MEMORY_EVOLUTION_MODE === 'candidate_write' &&
    (environment.MEMORY_EVOLUTION_OBSERVATION_SCOPE_HASHES.length === 0 ||
      environment.MEMORY_EVOLUTION_WRITE_SCOPE_HASHES.length === 0)
  ) {
    throw new Error(
      'Invalid environment configuration: MEMORY_EVOLUTION_OBSERVATION_SCOPE_HASHES, MEMORY_EVOLUTION_WRITE_SCOPE_HASHES',
    );
  }

  if (
    environment.MEMORY_EVOLUTION_CURATOR === 'openai' &&
    (environment.MEMORY_EVOLUTION_DELIVERY === 'outbox' ||
      environment.MEMORY_EVOLUTION_MODE === 'candidate_write')
  ) {
    const required = [
      'MEMORY_EVOLUTION_OUTBOX_COMPLETED_RETENTION_MS',
      'MEMORY_EVOLUTION_OUTBOX_DEAD_LETTER_RETENTION_MS',
      'MEMORY_EVOLUTION_BUDGET_REQUESTS',
      'MEMORY_EVOLUTION_BUDGET_INPUT_TOKENS',
      'MEMORY_EVOLUTION_BUDGET_OUTPUT_TOKENS',
      'MEMORY_EVOLUTION_BUDGET_COST_MICROUNITS',
      'MEMORY_EVOLUTION_BREAKER_FAILURE_THRESHOLD',
      'MEMORY_EVOLUTION_BREAKER_WINDOW_MS',
      'MEMORY_EVOLUTION_BREAKER_COOLDOWN_MS',
      'MEMORY_EVOLUTION_BREAKER_HALF_OPEN_PROBES',
    ] as const;
    const missing = required.filter((key) => environment[key] <= 0);
    if (missing.length > 0)
      throw new Error(`Invalid environment configuration: ${missing.sort().join(', ')}`);
  }

  if (
    environment.MEMORY_EVOLUTION_DELIVERY === 'outbox' &&
    (environment.NODE_ENV === 'production' || environment.MEMORY_EVOLUTION_MODE !== 'shadow')
  ) {
    throw new Error('Invalid environment configuration: MEMORY_EVOLUTION_DELIVERY');
  }

  if (environment.NODE_ENV === 'production' && environment.CURATOR_MODE === 'development') {
    throw new Error('Invalid environment configuration: CURATOR_MODE');
  }

  if (environment.NODE_ENV === 'production' && environment.INFERENCE_MODE === 'deterministic') {
    throw new Error('Invalid environment configuration: INFERENCE_MODE');
  }

  const profileMode =
    environment.SABIO_RUNTIME_PROFILE === 'sabio-deterministic-test-v1'
      ? 'deterministic'
      : 'openai';
  if (raw.INFERENCE_MODE !== undefined && environment.INFERENCE_MODE !== profileMode) {
    throw new Error('Invalid environment configuration: INFERENCE_MODE, SABIO_RUNTIME_PROFILE');
  }
  if (environment.NODE_ENV === 'production' && profileMode === 'deterministic') {
    throw new Error('Invalid environment configuration: SABIO_RUNTIME_PROFILE');
  }

  if (environment.SABIO_RUNTIME_PROFILE !== 'sabio-deterministic-test-v1') {
    const apiKey = environment.OPENAI_API_KEY;
    if (apiKey === undefined || apiKey.trim().length === 0 || isPlaceholder(apiKey)) {
      throw new Error('Invalid environment configuration: OPENAI_API_KEY');
    }
  }

  if (
    environment.NODE_ENV === 'production' &&
    environment.INFERENCE_CONTEXT_POLICY !== 'conversation-context-v1'
  ) {
    throw new Error('Invalid environment configuration: INFERENCE_CONTEXT_POLICY');
  }

  if (environment.OSTAR_CONTEXT_CANDIDATE_ENABLED && environment.NODE_ENV !== 'development') {
    throw new Error('Invalid environment configuration: OSTAR_CONTEXT_CANDIDATE_ENABLED');
  }
  if (
    environment.SABIO_RUNTIME_PROFILE === 'sabio-canonical-library-v1' &&
    environment.NODE_ENV !== 'development' &&
    !(environment.NODE_ENV === 'production' && environment.SABIO_CANONICAL_LIBRARY_BETA_ENABLED)
  ) {
    throw new Error('Invalid environment configuration: SABIO_RUNTIME_PROFILE');
  }
  if (
    environment.SABIO_CANONICAL_LIBRARY_BETA_ENABLED &&
    (environment.NODE_ENV !== 'production' ||
      environment.SABIO_RUNTIME_PROFILE !== 'sabio-canonical-library-v1')
  ) {
    throw new Error('Invalid environment configuration: SABIO_CANONICAL_LIBRARY_BETA_ENABLED');
  }
  if (
    (environment.SABIO_RUNTIME_PROFILE === 'sabio-canonical-library-v1' ||
      environment.SABIO_RUNTIME_PROFILE === 'sabio-organism-v1') &&
    !environment.OPENAI_ALLOWED_MODELS.includes('gpt-5.6-luna')
  ) {
    throw new Error('Invalid environment configuration: OPENAI_ALLOWED_MODELS');
  }
  if (environment.OSTAR_CONTEXT_CANDIDATE_ENABLED) {
    const apiKey = environment.OPENAI_API_KEY;
    if (apiKey === undefined || apiKey.trim().length === 0 || isPlaceholder(apiKey)) {
      throw new Error('Invalid environment configuration: OPENAI_API_KEY');
    }
  }

  if (environment.NODE_ENV === 'production' && environment.IDENTITY_MODE !== 'bearer') {
    throw new Error('Invalid environment configuration: IDENTITY_MODE');
  }

  if (
    environment.IDENTITY_MODE === 'bearer' &&
    (environment.CLERK_SECRET_KEY === undefined ||
      environment.CLERK_SECRET_KEY.trim().length === 0 ||
      isPlaceholder(environment.CLERK_SECRET_KEY))
  ) {
    throw new Error('Invalid environment configuration: CLERK_SECRET_KEY');
  }

  if (environment.INFERENCE_MODE === 'openai') {
    const apiKey = environment.OPENAI_API_KEY;
    if (apiKey === undefined || apiKey.trim().length === 0 || isPlaceholder(apiKey)) {
      throw new Error('Invalid environment configuration: OPENAI_API_KEY');
    }
    if (environment.OPENAI_MODEL.trim().length === 0) {
      throw new Error('Invalid environment configuration: OPENAI_MODEL');
    }
  }

  if (environment.TEMPORARY_MEDIA_MODE === 'fake' && environment.NODE_ENV !== 'test') {
    throw new Error('Invalid environment configuration: TEMPORARY_MEDIA_MODE');
  }
  if (environment.NODE_ENV === 'production' && environment.TEMPORARY_MEDIA_MODE !== 'openai') {
    throw new Error('Invalid environment configuration: TEMPORARY_MEDIA_MODE');
  }
  if (environment.TEMPORARY_MEDIA_MODE === 'openai') {
    const apiKey = environment.OPENAI_API_KEY;
    if (apiKey === undefined || apiKey.trim().length === 0 || isPlaceholder(apiKey)) {
      throw new Error('Invalid environment configuration: OPENAI_API_KEY');
    }
  }

  if (!environment.OPENAI_ALLOWED_MODELS.includes(environment.OPENAI_MODEL)) {
    throw new Error('Invalid environment configuration: OPENAI_MODEL');
  }

  return environment;
}

function numericPilotSafetyValues(
  raw: Record<string, unknown>,
  profile: unknown,
): Pick<
  Environment,
  | 'MEMORY_EVOLUTION_OUTBOX_COMPLETED_RETENTION_MS'
  | 'MEMORY_EVOLUTION_OUTBOX_DEAD_LETTER_RETENTION_MS'
  | 'MEMORY_EVOLUTION_BUDGET_REQUESTS'
  | 'MEMORY_EVOLUTION_BUDGET_INPUT_TOKENS'
  | 'MEMORY_EVOLUTION_BUDGET_OUTPUT_TOKENS'
  | 'MEMORY_EVOLUTION_BUDGET_COST_MICROUNITS'
  | 'MEMORY_EVOLUTION_BREAKER_FAILURE_THRESHOLD'
  | 'MEMORY_EVOLUTION_BREAKER_WINDOW_MS'
  | 'MEMORY_EVOLUTION_BREAKER_COOLDOWN_MS'
  | 'MEMORY_EVOLUTION_BREAKER_HALF_OPEN_PROBES'
> {
  const keys = [
    'MEMORY_EVOLUTION_OUTBOX_COMPLETED_RETENTION_MS',
    'MEMORY_EVOLUTION_OUTBOX_DEAD_LETTER_RETENTION_MS',
    'MEMORY_EVOLUTION_BUDGET_REQUESTS',
    'MEMORY_EVOLUTION_BUDGET_INPUT_TOKENS',
    'MEMORY_EVOLUTION_BUDGET_OUTPUT_TOKENS',
    'MEMORY_EVOLUTION_BUDGET_COST_MICROUNITS',
    'MEMORY_EVOLUTION_BREAKER_FAILURE_THRESHOLD',
    'MEMORY_EVOLUTION_BREAKER_WINDOW_MS',
    'MEMORY_EVOLUTION_BREAKER_COOLDOWN_MS',
    'MEMORY_EVOLUTION_BREAKER_HALF_OPEN_PROBES',
  ] as const;
  const approved =
    profile === 'memory-shadow-pilot-v1'
      ? {
          MEMORY_EVOLUTION_OUTBOX_COMPLETED_RETENTION_MS: 86_400_000,
          MEMORY_EVOLUTION_OUTBOX_DEAD_LETTER_RETENTION_MS: 604_800_000,
          MEMORY_EVOLUTION_BUDGET_REQUESTS: 20,
          MEMORY_EVOLUTION_BUDGET_INPUT_TOKENS: 25_000,
          MEMORY_EVOLUTION_BUDGET_OUTPUT_TOKENS: 8_000,
          MEMORY_EVOLUTION_BUDGET_COST_MICROUNITS: 50_000,
          MEMORY_EVOLUTION_BREAKER_FAILURE_THRESHOLD: 3,
          MEMORY_EVOLUTION_BREAKER_WINDOW_MS: 300_000,
          MEMORY_EVOLUTION_BREAKER_COOLDOWN_MS: 600_000,
          MEMORY_EVOLUTION_BREAKER_HALF_OPEN_PROBES: 1,
        }
      : undefined;
  return Object.fromEntries(
    keys.map((key) => [key, raw[key] === undefined ? (approved?.[key] ?? 0) : Number(raw[key])]),
  ) as ReturnType<typeof numericPilotSafetyValues>;
}

function defaultInferenceContextPolicy(): InferenceContextPolicy {
  return 'conversation-context-v1';
}

function defaultMemoryEvolutionMode(nodeEnvironment: unknown): MemoryEvolutionMode {
  return nodeEnvironment === 'production' ? 'off' : 'shadow';
}

function defaultTemporaryMediaMode(nodeEnvironment: unknown): TemporaryMediaMode {
  if (nodeEnvironment === 'test') return 'fake';
  return nodeEnvironment === 'production' ? 'openai' : 'disabled';
}

function isPlaceholder(value: string): boolean {
  return /^(change-?me|replace-?me|your[_-]?openai[_-]?api[_-]?key)$/i.test(value.trim());
}

function parseAllowedModels(value: unknown): string[] {
  if (value === undefined) {
    return ['gpt-5.6-luna', 'gpt-5.6-terra', 'gpt-5.6-sol', 'gpt-5-mini', 'gpt-5-nano'];
  }
  if (typeof value !== 'string') {
    return [];
  }
  return value
    .split(',')
    .map((model) => model.trim())
    .filter((model) => model.length > 0);
}

function parseCorsAllowedOrigins(value: unknown): string[] {
  if (value === undefined || value === '') return [];
  if (typeof value !== 'string') return [];
  const origins = value.split(',').map((origin) => origin.trim());
  if (origins.some((origin) => origin.length === 0)) return [];
  return [...new Set(origins)];
}

function isExactHttpOrigin(value: string): boolean {
  try {
    const url = new URL(value);
    return (url.protocol === 'http:' || url.protocol === 'https:') && url.origin === value;
  } catch {
    return false;
  }
}

function parseScopeHashes(value: unknown): string[] {
  if (value === undefined || value === '') return [];
  if (typeof value !== 'string') return [];
  const hashes = value.split(',').map((item) => item.trim());
  return hashes.some((item) => item === '') ? [] : hashes;
}
