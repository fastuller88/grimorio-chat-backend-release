import {
  Body,
  ConflictException,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Post,
  Res,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiHeader,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { Response } from 'express';

import { AuthenticatedCurator } from '../../identity/api/authenticated-curator';
import { DevelopmentCuratorGuard } from '../../identity/api/development-curator.guard';
import type { AuthenticatedCuratorContext } from '../../identity/application/authenticated-curator-context';
import {
  GrimorioConflictError,
  GrimorioInvalidManifestError,
  GrimorioNotFoundError,
} from '../application/grimorio.errors';
import { GrimorioService } from '../application/grimorio.service';
import {
  GRIMORIO_RETRIEVAL_PORT,
  type GrimorioRetrievalPort,
} from '../application/ports/grimorio-retrieval.port';
import type {
  GrimorioRelease,
  KnowledgeDocument,
  KnowledgeDocumentVersion,
} from '../domain/grimorio';
import {
  CreateGrimorioReleaseDto,
  CreateKnowledgeDocumentDto,
  CreateKnowledgeVersionDto,
  CurrentGrimorioReleaseResponseDto,
  GrimorioReleaseResponseDto,
  KnowledgeDocumentResponseDto,
  KnowledgeVersionResponseDto,
  RetrievalPreviewDto,
  RetrievalPreviewResponseDto,
} from './grimorio.dtos';

@ApiTags('grimorio')
@ApiHeader({
  name: 'X-Grimorio-Curator-Id',
  required: true,
  description: 'Development-only curator authority.',
})
@UseGuards(DevelopmentCuratorGuard)
@ApiUnauthorizedResponse({ description: 'Curator context is missing or disabled.' })
@ApiBadRequestResponse({ description: 'Request validation failed.' })
@Controller('grimorio')
export class GrimorioController {
  constructor(
    private readonly service: GrimorioService,
    @Inject(GRIMORIO_RETRIEVAL_PORT) private readonly retrieval: GrimorioRetrievalPort,
  ) {}

  @Post('documents')
  @ApiOperation({ summary: 'Create a stable knowledge document' })
  @ApiCreatedResponse({ type: KnowledgeDocumentResponseDto })
  @ApiResponse({ status: 200, type: KnowledgeDocumentResponseDto })
  @ApiConflictResponse()
  async createDocument(
    @AuthenticatedCurator() curator: AuthenticatedCuratorContext,
    @Body() input: CreateKnowledgeDocumentDto,
    @Res({ passthrough: true }) response: Response,
  ): Promise<KnowledgeDocumentResponseDto> {
    try {
      const result = await this.service.createDocument({ curatorId: curator.curatorId, ...input });
      response.status(result.created ? HttpStatus.CREATED : HttpStatus.OK);
      return mapDocument(result.document);
    } catch (error: unknown) {
      this.rethrow(error);
    }
  }

  @Post('documents/:documentId/versions')
  @ApiOperation({ summary: 'Create an immutable knowledge document version' })
  @ApiCreatedResponse({ type: KnowledgeVersionResponseDto })
  @ApiResponse({ status: 200, type: KnowledgeVersionResponseDto })
  @ApiNotFoundResponse()
  @ApiConflictResponse()
  async createVersion(
    @AuthenticatedCurator() curator: AuthenticatedCuratorContext,
    @Param('documentId', new ParseUUIDPipe({ version: '4' })) documentId: string,
    @Body() input: CreateKnowledgeVersionDto,
    @Res({ passthrough: true }) response: Response,
  ): Promise<KnowledgeVersionResponseDto> {
    try {
      const result = await this.service.createVersion({
        curatorId: curator.curatorId,
        documentId,
        ...input,
      });
      response.status(result.created ? HttpStatus.CREATED : HttpStatus.OK);
      return mapVersion(result.version);
    } catch (error: unknown) {
      this.rethrow(error);
    }
  }

  @Post('releases')
  @ApiOperation({ summary: 'Create an immutable draft release manifest' })
  @ApiCreatedResponse({ type: GrimorioReleaseResponseDto })
  @ApiResponse({ status: 200, type: GrimorioReleaseResponseDto })
  @ApiConflictResponse()
  async createRelease(
    @AuthenticatedCurator() curator: AuthenticatedCuratorContext,
    @Body() input: CreateGrimorioReleaseDto,
    @Res({ passthrough: true }) response: Response,
  ): Promise<GrimorioReleaseResponseDto> {
    try {
      const result = await this.service.createRelease({ curatorId: curator.curatorId, ...input });
      response.status(result.created ? HttpStatus.CREATED : HttpStatus.OK);
      return mapRelease(result.release);
    } catch (error: unknown) {
      this.rethrow(error);
    }
  }

  @Post('releases/:releaseId/publish')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Publish a draft release atomically' })
  @ApiOkResponse({ type: CurrentGrimorioReleaseResponseDto })
  @ApiNotFoundResponse()
  @ApiConflictResponse()
  async publish(
    @Param('releaseId', new ParseUUIDPipe({ version: '4' })) releaseId: string,
  ): Promise<CurrentGrimorioReleaseResponseDto> {
    try {
      return mapCurrent(await this.service.publish(releaseId));
    } catch (error: unknown) {
      this.rethrow(error);
    }
  }

  @Post('releases/:releaseId/rollback')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Roll back to a previously published release' })
  @ApiOkResponse({ type: CurrentGrimorioReleaseResponseDto })
  @ApiNotFoundResponse()
  @ApiConflictResponse()
  async rollback(
    @Param('releaseId', new ParseUUIDPipe({ version: '4' })) releaseId: string,
  ): Promise<CurrentGrimorioReleaseResponseDto> {
    try {
      return mapCurrent(await this.service.rollback(releaseId));
    } catch (error: unknown) {
      this.rethrow(error);
    }
  }

  @Get('releases/current')
  @ApiOperation({ summary: 'Inspect the current published release pointer' })
  @ApiOkResponse({ type: CurrentGrimorioReleaseResponseDto })
  @ApiNotFoundResponse()
  async current(): Promise<CurrentGrimorioReleaseResponseDto> {
    const current = await this.service.getCurrent();
    if (current === null)
      throw new NotFoundException({
        code: 'grimorio_release_not_found',
        message: 'Published Grimorio release not found',
      });
    return mapCurrent(current);
  }

  @Post('retrieval/preview')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Preview bounded retrieval for a current or draft release' })
  @ApiOkResponse({ type: RetrievalPreviewResponseDto })
  @ApiNotFoundResponse()
  async preview(@Body() input: RetrievalPreviewDto): Promise<RetrievalPreviewResponseDto> {
    try {
      return await this.retrieval.retrieve(input);
    } catch (error: unknown) {
      this.rethrow(error);
    }
  }

  private rethrow(error: unknown): never {
    if (error instanceof GrimorioNotFoundError)
      throw new NotFoundException({
        code: 'grimorio_resource_not_found',
        message: 'Grimorio resource not found',
      });
    if (error instanceof GrimorioConflictError)
      throw new ConflictException({
        code: 'grimorio_conflict',
        message: 'Grimorio operation conflicts with current state',
      });
    if (error instanceof GrimorioInvalidManifestError)
      throw new ConflictException({
        code: 'grimorio_invalid_manifest',
        message: 'Grimorio release manifest is invalid',
      });
    throw error;
  }
}

function mapDocument(v: KnowledgeDocument): KnowledgeDocumentResponseDto {
  return {
    id: v.id,
    clientDocumentId: v.clientDocumentId,
    slug: v.slug,
    createdAt: v.createdAt.toISOString(),
  };
}
function mapVersion(v: KnowledgeDocumentVersion): KnowledgeVersionResponseDto {
  return {
    id: v.id,
    clientVersionId: v.clientVersionId,
    documentId: v.documentId,
    version: v.version,
    title: v.title,
    sourceChecksum: v.sourceChecksum,
    tags: v.tags,
    aliases: v.aliases,
    chunkCount: v.chunks.length,
    createdAt: v.createdAt.toISOString(),
  };
}
function mapRelease(v: GrimorioRelease): GrimorioReleaseResponseDto {
  return {
    id: v.id,
    clientReleaseId: v.clientReleaseId,
    versionIds: v.versionIds,
    status: v.status,
    createdAt: v.createdAt.toISOString(),
    publishedAt: v.publishedAt?.toISOString() ?? null,
  };
}
function mapCurrent(v: {
  releaseId: string;
  revision: number;
  activatedAt: Date;
}): CurrentGrimorioReleaseResponseDto {
  return { releaseId: v.releaseId, revision: v.revision, activatedAt: v.activatedAt.toISOString() };
}
