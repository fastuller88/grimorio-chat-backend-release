import { Inject, Injectable, Logger, type OnApplicationBootstrap } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import type { Environment } from '../../../../config/environment';
import {
  intersectSabioMemoryScopeHashes,
  resolveEffectiveSabioMemoryRuntime,
} from '../../../../config/sabio-memory-runtime';

import {
  SABIO_RUNTIME_PROFILE,
  type SabioRuntimeProfile,
} from '../../application/sabio-runtime-profile';

@Injectable()
export class SabioRuntimeProfileReporter implements OnApplicationBootstrap {
  private readonly logger = new Logger(SabioRuntimeProfileReporter.name);

  constructor(
    @Inject(SABIO_RUNTIME_PROFILE)
    private readonly profile: SabioRuntimeProfile,
    private readonly config: ConfigService<Environment, true>,
  ) {}

  onApplicationBootstrap(): void {
    const eligibleMemoryScopes = intersectSabioMemoryScopeHashes(
      this.config.get('MEMORY_EVOLUTION_OBSERVATION_SCOPE_HASHES', { infer: true }),
      this.config.get('MEMORY_EVOLUTION_WRITE_SCOPE_HASHES', { infer: true }),
    );
    const effectiveMemory = resolveEffectiveSabioMemoryRuntime(
      this.profile.id,
      this.config.get('NODE_ENV', { infer: true }),
      eligibleMemoryScopes.length,
    );
    this.logger.log({
      event: 'sabio_runtime_profile_active',
      profileId: this.profile.id,
      profileVersion: this.profile.version,
      profileContentHash: this.profile.contentHash,
      generatorMode: this.profile.generator.mode,
      generatorModel: this.profile.generator.model,
      generatorReasoningEffort: this.profile.generator.reasoningEffort,
      generatorVerbosity: this.profile.generator.verbosity,
      generatorMaxOutputTokens: this.profile.generator.maxOutputTokens,
      contextCandidateId: this.profile.context.candidateId,
      nativeHistoryMaxMessages: this.profile.context.nativeHistoryLimit.maxTurns,
      nativeHistoryMaxEstimatedTokens: this.profile.context.nativeHistoryLimit.maxEstimatedTokens,
      extensionsMode: this.profile.extensions.mode,
      memoryExtensionMode: this.profile.extensions.memory,
      continuityExtensionMode: this.profile.extensions.continuity,
      lineageExtensionMode: this.profile.extensions.lineage,
      selectorMode: this.profile.context.selector.mode,
      selectorPrimaryModel: this.profile.context.selector.primaryModel,
      selectorFallbackModel: this.profile.context.selector.fallbackModel,
      continuityMode: this.profile.continuity.mode,
      continuityModel: this.profile.continuity.model,
      memoryExplicitIntentMode: this.profile.memory.explicitIntent.mode,
      memoryLivingConfiguredMode: this.profile.memory.livingMemory.mode,
      memoryLivingEffectiveMode: effectiveMemory.mode,
      memoryLivingModel: effectiveMemory.model,
      memoryLivingPersistence: effectiveMemory.persistence,
      memoryLivingEligibility: effectiveMemory.eligibility,
      memoryLivingEligibleScopeCount: eligibleMemoryScopes.length,
      lineageMode: this.profile.lineage.mode,
      lineageModel: this.profile.lineage.model,
      providerStore: false,
      providerMaxRetries: 0,
    });
  }
}
