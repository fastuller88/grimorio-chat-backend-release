import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Post,
  Res,
  ServiceUnavailableException,
  UseGuards,
} from '@nestjs/common';
import type { Response } from 'express';
import { ApiExcludeController } from '@nestjs/swagger';

import { DevelopmentIdentityGuard } from '../../identity/api/development-identity.guard';
import { AuthenticatedUser } from '../../identity/api/authenticated-user';
import type { AuthenticatedUserContext } from '../../identity/application/authenticated-user-context';
import { ConversationNotFoundError } from '../../conversations/application/conversation.errors';
import {
  AssistantResponseAlreadyActiveError,
  AssistantResponseIdempotencyConflictError,
  AssistantResponseNotFoundError,
  AssistantResponseSourceMessageNotFoundError,
} from '../../conversations/application/conversation.errors';
import { CreateAssistantResponseUseCase } from '../../conversations/application/create-assistant-response.use-case';
import { DeleteOwnedConversationUseCase } from '../../conversations/application/delete-owned-conversation.use-case';
import type {
  AssistantResponse,
  AssistantResponseContextProvenance,
  AssistantResponseFailureDiagnosticCode,
} from '../../conversations/domain/assistant-response';
import {
  LANGUAGE_MODEL_CATALOG,
  LanguageModelSelectionError,
  type LanguageModelCatalog,
  type LanguageModelCatalogSnapshot,
} from '../../inference/application/language-model.port';
import { Inject } from '@nestjs/common';
import {
  PreviewDevelopmentChatContextUseCase,
  type DevelopmentChatContextPreview,
  DevelopmentChatContextSourceError,
} from '../application/preview-development-chat-context.use-case';
import { OstarLiveSelectorUnavailableError } from '../../assistant-inference/application/prepare-ostar-assistant-response-context.use-case';
import { DevelopmentChatGuard } from './development-chat.guard';
import {
  DevelopmentChatContextRequestDto,
  DevelopmentChatCreateResponseRequestDto,
} from './development-chat.dtos';
import { DevelopmentChatHistoryUseCase } from '../application/development-chat-history.use-case';
import type {
  DevelopmentConversationSummary,
  DevelopmentConversationTimeline,
} from '../application/development-chat-history.use-case';
import {
  DevelopmentChatUsageUseCase,
  type DevelopmentChatUsageSummary,
} from '../application/development-chat-usage.use-case';
import { ListConversationMemoryCandidates } from '../../memory/evolution/application/list-conversation-memory-candidates';
import { ActivateConversationMemoryCandidate } from '../../memory/evolution/application/activate-conversation-memory-candidate';
import { isLivingMemoryActivationEligible } from '../../memory/evolution/application/living-memory-candidate-writer';
import type { LivingMemoryCandidateMetadata } from '../../memory/evolution/domain/memory-evolution';
import {
  InspectDevelopmentChatResponseUseCase,
  type DevelopmentSelectedMemoryResolution,
} from '../application/inspect-development-chat-response.use-case';
import { GetOrganicLineageLaboratoryUseCase } from '../application/get-organic-lineage-laboratory.use-case';
import {
  SABIO_RUNTIME_PROFILE,
  type SabioRuntimeProfile,
} from '../../inference/application/sabio-runtime-profile';
import {
  DevelopmentChatRuntimeProfileUnavailableError,
  isDevelopmentChatRuntimeCompatibleWithProfile,
  listDevelopmentChatRuntimes,
  resolveDevelopmentChatRuntime,
  type DevelopmentChatRuntime,
  type DevelopmentChatRuntimeId,
  type ResolvedDevelopmentChatRuntime,
} from '../application/development-chat-runtime';

@ApiExcludeController()
@UseGuards(DevelopmentChatGuard, DevelopmentIdentityGuard)
@Controller('dev-chat')
export class DevelopmentChatController {
  constructor(
    private readonly previewContext: PreviewDevelopmentChatContextUseCase,
    private readonly history: DevelopmentChatHistoryUseCase,
    private readonly usage: DevelopmentChatUsageUseCase,
    private readonly createResponse: CreateAssistantResponseUseCase,
    private readonly inspectResponse: InspectDevelopmentChatResponseUseCase,
    private readonly deleteConversation: DeleteOwnedConversationUseCase,
    private readonly listMemoryCandidates: ListConversationMemoryCandidates,
    private readonly activateMemoryCandidate: ActivateConversationMemoryCandidate,
    private readonly organicLineage: GetOrganicLineageLaboratoryUseCase,
    @Inject(LANGUAGE_MODEL_CATALOG)
    private readonly languageModels: LanguageModelCatalog,
    @Inject(SABIO_RUNTIME_PROFILE)
    private readonly runtimeProfile: SabioRuntimeProfile,
  ) {}

  @Get('conversations/:conversationId/lineage')
  async getOrganicLineage(
    @AuthenticatedUser() user: AuthenticatedUserContext,
    @Param('conversationId', new ParseUUIDPipe({ version: '4' })) conversationId: string,
  ): Promise<DevelopmentOrganicLineageSnapshot> {
    const snapshot = await this.organicLineage.execute({ ownerId: user.ownerId, conversationId });
    if (snapshot === null) throw new ConversationNotFoundError();
    return {
      dispositions: snapshot.dispositions.map((item) => ({
        key: item.key,
        version: item.version,
        state: item.state,
        orientation: item.orientation,
        contexts: [...item.contexts],
        reinforcementCount: item.reinforcementEpisodeIds.length,
        weakeningCount: item.weakeningSignalIds.length,
        contradictionCount: item.contradictionSignalIds.length,
        lastEvolvedAt: item.lastEvolvedAt,
      })),
      lastObservation: snapshot.lastObservation,
    };
  }

  @Get('inference-options')
  inferenceOptions(): DevelopmentChatInferenceOptions {
    const models = this.languageModels.snapshot();
    const defaultRuntimeId: DevelopmentChatRuntimeId =
      this.runtimeProfile.id === 'sabio-organism-v1'
        ? 'organism-v1'
        : this.runtimeProfile.id === 'sabio-canonical-library-v1'
          ? 'canonical-library-v1'
          : this.runtimeProfile.id === 'sabio-restored-v1'
            ? 'ostar-v1'
            : 'local-deterministic-v1';
    return {
      ...models,
      runtimeProfile: this.runtimeProfile,
      defaultRuntimeId,
      runtimes: listDevelopmentChatRuntimes().map((runtime) => ({
        ...runtime,
        capabilities: [...runtime.capabilities],
        available: this.runtimeAvailable(runtime, models),
      })),
    };
  }

  @Get('conversations/:conversationId/responses/:responseId/diagnostics')
  async getResponseDiagnostics(
    @AuthenticatedUser() user: AuthenticatedUserContext,
    @Param('conversationId', new ParseUUIDPipe({ version: '4' })) conversationId: string,
    @Param('responseId', new ParseUUIDPipe({ version: '4' })) responseId: string,
  ): Promise<DevelopmentChatResponseDiagnostics> {
    try {
      const inspected = await this.inspectResponse.execute(
        conversationId,
        responseId,
        user.ownerId,
      );
      return this.mapDiagnostics(
        inspected.response,
        inspected.selectedMemories,
        inspected.continuity,
      );
    } catch (error: unknown) {
      this.rethrow(error);
    }
  }

  @Get('conversations')
  list(
    @AuthenticatedUser() user: AuthenticatedUserContext,
  ): Promise<DevelopmentConversationSummary[]> {
    return this.history.list(user.ownerId);
  }

  @Get('conversations/:conversationId/usage')
  async getUsage(
    @AuthenticatedUser() user: AuthenticatedUserContext,
    @Param('conversationId', new ParseUUIDPipe({ version: '4' })) conversationId: string,
  ): Promise<DevelopmentChatUsageSummary> {
    try {
      return await this.usage.execute(conversationId, user.ownerId);
    } catch (error: unknown) {
      this.rethrow(error);
    }
  }

  @Get('conversations/:conversationId')
  async get(
    @AuthenticatedUser() user: AuthenticatedUserContext,
    @Param('conversationId', new ParseUUIDPipe({ version: '4' })) conversationId: string,
  ): Promise<DevelopmentConversationTimeline> {
    try {
      return await this.history.get(conversationId, user.ownerId);
    } catch (error: unknown) {
      this.rethrow(error);
    }
  }

  @Get('conversations/:conversationId/memory-candidates')
  async listConversationMemoryCandidates(
    @AuthenticatedUser() user: AuthenticatedUserContext,
    @Param('conversationId', new ParseUUIDPipe({ version: '4' })) conversationId: string,
  ): Promise<DevelopmentMemoryCandidate[]> {
    const candidates = await this.listMemoryCandidates.execute({
      ownerId: user.ownerId,
      conversationId,
    });
    if (candidates === null) throw new ConversationNotFoundError();
    return candidates.map((candidate) => ({
      id: candidate.id,
      kind: candidate.kind,
      claim: candidate.claim,
      status: candidate.status,
      createdAt: candidate.createdAt.toISOString(),
      livingMemory: candidate.livingMemory ?? null,
      sensitivity: candidate.sensitivity,
      activationEligible:
        candidate.status === 'candidate' && isLivingMemoryActivationEligible(candidate),
      activationConfirmationRequired: false,
      activationBlockReason:
        candidate.status === 'candidate' && !isLivingMemoryActivationEligible(candidate)
          ? candidate.livingMemory === undefined && candidate.sensitivity !== 'normal'
            ? 'La candidata sensible no pertenece a memoria viva'
            : 'Contiene una interpretación del Sabio'
          : null,
    }));
  }

  @Post('conversations/:conversationId/memory-candidates/:candidateId/activate')
  async activateConversationMemoryCandidate(
    @AuthenticatedUser() user: AuthenticatedUserContext,
    @Param('conversationId', new ParseUUIDPipe({ version: '4' })) conversationId: string,
    @Param('candidateId') candidateId: string,
  ): Promise<DevelopmentMemoryCandidate> {
    const candidate = await this.activateMemoryCandidate.execute({
      ownerId: user.ownerId,
      conversationId,
      candidateId,
    });
    if (candidate === null) {
      throw new NotFoundException({
        code: 'memory_candidate_not_found',
        message: 'Memory not found',
      });
    }
    return {
      id: candidate.id,
      kind: candidate.kind,
      claim: candidate.claim,
      status: candidate.status,
      createdAt: candidate.createdAt.toISOString(),
      livingMemory: candidate.livingMemory ?? null,
      sensitivity: candidate.sensitivity,
      activationEligible: false,
      activationConfirmationRequired: false,
      activationBlockReason: null,
    };
  }

  @Post('conversations/:conversationId/responses')
  async createLaboratoryResponse(
    @AuthenticatedUser() user: AuthenticatedUserContext,
    @Param('conversationId', new ParseUUIDPipe({ version: '4' })) conversationId: string,
    @Body() request: DevelopmentChatCreateResponseRequestDto,
    @Res({ passthrough: true }) httpResponse: Response,
  ): Promise<{ id: string }> {
    try {
      const resolved = this.resolveRuntime(request.runtimeId);
      const result = await this.createResponse.execute({
        ownerId: user.ownerId,
        conversationId,
        clientResponseId: request.clientResponseId,
        sourceMessageId: request.sourceMessageId,
        inferenceSelection: {
          ...resolved.selection,
          runtimeId: resolved.runtime.id,
          contextPolicy: resolved.runtime.contextPolicy,
        },
      });
      httpResponse.status(result.created ? HttpStatus.CREATED : HttpStatus.OK);
      return { id: result.response.id };
    } catch (error: unknown) {
      this.rethrow(error);
    }
  }

  @Delete('conversations/:conversationId')
  @HttpCode(HttpStatus.NO_CONTENT)
  async delete(
    @AuthenticatedUser() user: AuthenticatedUserContext,
    @Param('conversationId', new ParseUUIDPipe({ version: '4' })) conversationId: string,
  ): Promise<void> {
    try {
      await this.deleteConversation.execute(conversationId, user.ownerId);
    } catch (error: unknown) {
      this.rethrow(error);
    }
  }

  @Post('context')
  async preview(
    @AuthenticatedUser() user: AuthenticatedUserContext,
    @Body() request: DevelopmentChatContextRequestDto,
  ): Promise<DevelopmentChatContextPreview> {
    try {
      const resolved = this.resolveRuntime(request.runtimeId);
      return await this.previewContext.execute({
        ownerId: user.ownerId,
        ...(request.conversationId === undefined ? {} : { conversationId: request.conversationId }),
        ...(request.sourceMessageId === undefined
          ? {}
          : { sourceMessageId: request.sourceMessageId }),
        message: request.message ?? '',
        runtimeId: resolved.runtime.id,
        selection: resolved.selection,
        contextPolicy: resolved.runtime.contextPolicy,
      });
    } catch (error: unknown) {
      this.rethrow(error);
    }
  }

  private rethrow(error: unknown): never {
    if (error instanceof ConversationNotFoundError) {
      throw new NotFoundException({
        code: 'conversation_not_found',
        message: 'Conversation not found',
      });
    }
    if (error instanceof AssistantResponseNotFoundError) {
      throw new NotFoundException({ code: 'response_not_found', message: 'Response not found' });
    }
    if (error instanceof LanguageModelSelectionError) {
      if (error.reason === 'openai_unavailable') {
        throw new ServiceUnavailableException({
          code: 'openai_unavailable',
          message: 'OpenAI is not configured for the development laboratory',
        });
      }
      throw new BadRequestException({
        code: 'model_not_allowed',
        message: 'The selected model is not allowed',
      });
    }
    if (error instanceof DevelopmentChatContextSourceError) {
      throw new BadRequestException({
        code: 'context_source_invalid',
        message: 'The persisted source message is required and must match the preview message',
      });
    }
    if (error instanceof OstarLiveSelectorUnavailableError) {
      throw new ServiceUnavailableException({
        code: error.reason,
        message: 'Live O* evaluation requires an enabled and configured remote context selector',
      });
    }
    if (error instanceof DevelopmentChatRuntimeProfileUnavailableError) {
      throw new ServiceUnavailableException({
        code: error.reason,
        message: 'The selected runtime is unavailable under the active backend profile',
      });
    }
    if (error instanceof AssistantResponseSourceMessageNotFoundError) {
      throw new NotFoundException({
        code: 'response_source_message_not_found',
        message: 'Response source message not found',
      });
    }
    if (error instanceof AssistantResponseIdempotencyConflictError) {
      throw new BadRequestException({
        code: 'idempotency_conflict',
        message: 'Client response identifier conflicts with an existing response',
      });
    }
    if (error instanceof AssistantResponseAlreadyActiveError) {
      throw new ConflictException({
        code: 'response_already_active',
        message: 'Conversation already has an active response',
      });
    }
    throw error;
  }

  private mapDiagnostics(
    response: AssistantResponse,
    selectedMemories: readonly DevelopmentSelectedMemoryResolution[],
    continuity: Awaited<ReturnType<InspectDevelopmentChatResponseUseCase['execute']>>['continuity'],
  ): DevelopmentChatResponseDiagnostics {
    return {
      responseId: response.id,
      conversationId: response.conversationId,
      runtimeId:
        response.inferenceSelection?.runtimeId ??
        (response.inferenceSelection?.mode === 'deterministic'
          ? 'local-deterministic-v1'
          : response.inferenceSelection?.contextPolicy === 'sabio-organism-v1'
            ? 'organism-v1'
            : response.inferenceSelection?.contextPolicy === 'sabio-canonical-library-v1'
              ? 'canonical-library-v1'
              : 'ostar-v1'),
      status: response.status,
      sequence: response.sequence,
      execution: response.inferenceSelection ?? null,
      context:
        response.contextProvenance === null
          ? null
          : {
              candidateId: response.contextProvenance.candidateId,
              policy: response.contextProvenance.policy,
              asOf: response.contextProvenance.asOf.toISOString(),
              planHash: response.contextProvenance.planHash,
              route: response.contextProvenance.route,
              selector: response.contextProvenance.selector,
              sourceTurns: {
                count: response.contextProvenance.sourceTurns.length,
                purposes: [
                  ...new Set(response.contextProvenance.sourceTurns.map((turn) => turn.purpose)),
                ],
              },
              continuity: {
                ...continuity,
                portrait: {
                  ...continuity.portrait,
                  chapters: continuity.portrait.chapters.map((chapter) => ({
                    ...chapter,
                    generatedAt: chapter.generatedAt.toISOString(),
                    through: chapter.through.toISOString(),
                  })),
                },
                createdFromResponse:
                  continuity.createdFromResponse === null
                    ? null
                    : {
                        ...continuity.createdFromResponse,
                        generatedAt: continuity.createdFromResponse.generatedAt.toISOString(),
                        through: continuity.createdFromResponse.through.toISOString(),
                      },
              },
              memories: selectedMemories.map((memory) => ({
                ...memory,
                current:
                  memory.current === null
                    ? null
                    : {
                        ...memory.current,
                        updatedAt: memory.current.updatedAt.toISOString(),
                      },
              })),
              documents: response.contextProvenance.documents,
              pendingEvents: response.pendingContextEvents.map((event) => ({
                eventId: event.eventId,
                type: event.type,
                status: event.status,
                attempts: event.attempts,
                failureCode: event.failureCode,
              })),
              generationGate: response.contextProvenance.generationGate,
            },
      failure:
        response.failureDiagnosticCode === null
          ? null
          : this.describeFailure(response.failureDiagnosticCode),
      createdAt: response.createdAt.toISOString(),
      startedAt: response.startedAt?.toISOString() ?? null,
      finishedAt: response.finishedAt?.toISOString() ?? null,
    };
  }

  private describeFailure(
    code: AssistantResponseFailureDiagnosticCode,
  ): DevelopmentChatResponseFailure {
    const descriptions: Record<
      AssistantResponseFailureDiagnosticCode,
      Omit<DevelopmentChatResponseFailure, 'code'>
    > = {
      authentication_failed: {
        summary: 'OpenAI rechazó las credenciales configuradas.',
        suggestedAction: 'Verifica la clave, el proyecto y sus permisos.',
      },
      quota_exhausted: {
        summary: 'El proyecto de OpenAI no tiene cuota o crédito disponible.',
        suggestedAction: 'Revisa el saldo y los límites de gasto del proyecto.',
      },
      rate_limited: {
        summary: 'OpenAI rechazó temporalmente la solicitud por límite o cuota.',
        suggestedAction: 'Revisa créditos y límites del proyecto antes de reintentar.',
      },
      request_rejected: {
        summary: 'OpenAI rechazó el modelo o los parámetros de la solicitud.',
        suggestedAction: 'Verifica que el proyecto tenga acceso al modelo seleccionado.',
      },
      content_filtered: {
        summary: 'OpenAI interrumpió la respuesta por sus controles de contenido.',
        suggestedAction: 'Reformula la solicitud y revisa el contexto enviado.',
      },
      output_limit_reached: {
        summary: 'La respuesta alcanzó el máximo de tokens antes de completarse.',
        suggestedAction: 'Reduce el contexto o aumenta OPENAI_MAX_OUTPUT_TOKENS.',
      },
      timed_out: {
        summary: 'OpenAI no completó la solicitud dentro del tiempo permitido.',
        suggestedAction: 'Reintenta o revisa el timeout configurado.',
      },
      unavailable: {
        summary: 'No fue posible conectar con OpenAI o el servicio no estaba disponible.',
        suggestedAction: 'Comprueba la red y vuelve a intentar.',
      },
      provider_failed: {
        summary: 'OpenAI marcó la respuesta como fallida sin un código reconocido.',
        suggestedAction: 'Prueba otro modelo permitido y conserva los request IDs.',
      },
      provider_incomplete: {
        summary: 'OpenAI terminó la respuesta como incompleta sin una razón reconocida.',
        suggestedAction: 'Prueba otro modelo o reduce el contexto enviado.',
      },
      provider_error: {
        summary: 'OpenAI emitió un evento de error sin un código reconocido.',
        suggestedAction: 'Reintenta y conserva los request IDs para investigar.',
      },
      provider_stream_ended: {
        summary: 'El stream de OpenAI terminó sin confirmar una respuesta completada.',
        suggestedAction: 'Prueba otro modelo y conserva los request IDs para investigar.',
      },
      provider_sdk_error: {
        summary: 'El cliente de OpenAI produjo un error no clasificado.',
        suggestedAction: 'Revisa compatibilidad del SDK y conserva los request IDs.',
      },
      adapter_protocol_error: {
        summary: 'El adaptador recibió una estructura incompatible con lo esperado.',
        suggestedAction: 'Revisa la versión del SDK y el contrato de eventos del modelo.',
      },
      unexpected_provider_response: {
        summary: 'OpenAI devolvió una respuesta que el adaptador no pudo completar.',
        suggestedAction: 'Reintenta y revisa la compatibilidad del modelo si persiste.',
      },
      internal_generation_error: {
        summary: 'La generación falló dentro del backend.',
        suggestedAction: 'Revisa el request ID y los logs sanitizados del backend.',
      },
    };
    return { code, ...descriptions[code] };
  }

  private resolveRuntime(runtimeId: DevelopmentChatRuntimeId): ResolvedDevelopmentChatRuntime {
    const runtime = resolveDevelopmentChatRuntime(runtimeId);
    if (!isDevelopmentChatRuntimeCompatibleWithProfile(runtime.id, this.runtimeProfile.id)) {
      throw new DevelopmentChatRuntimeProfileUnavailableError();
    }
    const selection = this.languageModels.validateSelection({
      mode: runtime.executionMode,
      model: runtime.generatorModel,
    });
    return { runtime, selection };
  }

  private runtimeAvailable(
    runtime: DevelopmentChatRuntime,
    models: LanguageModelCatalogSnapshot,
  ): boolean {
    if (runtime.executionMode === 'deterministic') return true;
    if (!models.openAIAvailable || !models.allowedModels.includes(runtime.generatorModel)) {
      return false;
    }
    return isDevelopmentChatRuntimeCompatibleWithProfile(runtime.id, this.runtimeProfile.id);
  }
}

interface DevelopmentChatResponseFailure {
  code: AssistantResponseFailureDiagnosticCode;
  summary: string;
  suggestedAction: string;
}

interface DevelopmentChatInferenceOptions extends LanguageModelCatalogSnapshot {
  runtimeProfile: SabioRuntimeProfile;
  defaultRuntimeId: DevelopmentChatRuntimeId;
  runtimes: Array<DevelopmentChatRuntime & { available: boolean }>;
}

interface DevelopmentMemoryCandidate {
  id: string;
  kind: string;
  claim: string;
  status: string;
  createdAt: string;
  livingMemory: LivingMemoryCandidateMetadata | null;
  sensitivity: string;
  activationEligible: boolean;
  activationConfirmationRequired: boolean;
  activationBlockReason: string | null;
}

interface DevelopmentOrganicLineageSnapshot {
  dispositions: Array<{
    key: string;
    version: number;
    state: string;
    orientation: string;
    contexts: string[];
    reinforcementCount: number;
    weakeningCount: number;
    contradictionCount: number;
    lastEvolvedAt: string;
  }>;
  lastObservation: {
    responseId: string;
    outcome: string;
    observedAt: string;
  } | null;
}

interface DevelopmentChatResponseDiagnostics {
  responseId: string;
  conversationId: string;
  runtimeId: DevelopmentChatRuntimeId;
  status: AssistantResponse['status'];
  sequence: number;
  execution: AssistantResponse['inferenceSelection'] | null;
  context: {
    candidateId: 'sabio-ostar-context-v1' | 'sabio-canonical-library-v1' | 'sabio-organism-v1';
    policy: AssistantResponseContextProvenance['policy'];
    asOf: string;
    planHash: string;
    route: AssistantResponseContextProvenance['route'];
    selector: AssistantResponseContextProvenance['selector'];
    sourceTurns: {
      count: number;
      purposes: string[];
    };
    continuity: {
      responseMode: 'source_bound_chapters' | 'not_used';
      portrait: {
        sourceFingerprints: readonly string[];
        availability: 'not_used' | 'exact' | 'partial' | 'unavailable';
        content: string | null;
        chapters: Array<{
          content: string;
          sourceFingerprint: string;
          generatedAt: string;
          through: string;
        }>;
      };
      creationStatus: 'created' | 'not_created' | 'not_applicable' | 'unavailable';
      createdFromResponse: {
        content: string;
        sourceFingerprint: string;
        generatedAt: string;
        through: string;
      } | null;
    };
    memories: Array<
      Omit<DevelopmentSelectedMemoryResolution, 'current'> & {
        current:
          | (Omit<NonNullable<DevelopmentSelectedMemoryResolution['current']>, 'updatedAt'> & {
              updatedAt: string;
            })
          | null;
      }
    >;
    documents: AssistantResponseContextProvenance['documents'];
    pendingEvents: Array<{
      eventId: string;
      type: string;
      status: string;
      attempts: number;
      failureCode: string | null;
    }>;
    generationGate: AssistantResponseContextProvenance['generationGate'];
  } | null;
  failure: DevelopmentChatResponseFailure | null;
  createdAt: string;
  startedAt: string | null;
  finishedAt: string | null;
}
