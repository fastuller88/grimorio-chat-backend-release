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
  PayloadTooLargeException,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Res,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { Response } from 'express';

import { AuthenticatedUser } from '../../identity/api/authenticated-user';
import { OwnerAuthenticationGuard } from '../../identity/api/owner-authentication.guard';
import type { AuthenticatedUserContext } from '../../identity/application/authenticated-user-context';
import { ConfirmMemoryUseCase } from '../application/confirm-memory.use-case';
import { CorrectMemoryUseCase } from '../application/correct-memory.use-case';
import { CreateMemoryProposalUseCase } from '../application/create-memory-proposal.use-case';
import { DeleteMemoryUseCase } from '../application/delete-memory.use-case';
import { ExportMemoriesUseCase } from '../application/export-memories.use-case';
import { GetMemoryUseCase } from '../application/get-memory.use-case';
import { ListMemoriesUseCase } from '../application/list-memories.use-case';
import {
  MemoryIdempotencyConflictError,
  MemoryExportTooLargeError,
  MemoryNotFoundError,
  MemorySourceNotFoundError,
  MemoryVersionConflictError,
} from '../application/memory.errors';
import type { Memory } from '../domain/memory';
import { MemoryCursorCodec } from './memory-cursor.codec';
import {
  CorrectMemoryRequestDto,
  CreateMemoryProposalRequestDto,
  ListMemoriesQueryDto,
  MemoryExportResponseDto,
  MemoryPageResponseDto,
  MemoryResponseDto,
} from './memory.dtos';

@ApiTags('memories')
@ApiBearerAuth()
@UseGuards(OwnerAuthenticationGuard)
@ApiUnauthorizedResponse({ description: 'Authentication context is missing or invalid.' })
@ApiBadRequestResponse({ description: 'Request validation failed.' })
@Controller('memories')
export class MemoriesController {
  constructor(
    private readonly createProposal: CreateMemoryProposalUseCase,
    private readonly getMemory: GetMemoryUseCase,
    private readonly listMemories: ListMemoriesUseCase,
    private readonly confirmMemory: ConfirmMemoryUseCase,
    private readonly correctMemory: CorrectMemoryUseCase,
    private readonly deleteMemory: DeleteMemoryUseCase,
    private readonly exportMemories: ExportMemoriesUseCase,
    private readonly cursorCodec: MemoryCursorCodec,
  ) {}

  @Post()
  @ApiOperation({ summary: 'Create an idempotent personal-memory proposal' })
  @ApiCreatedResponse({ type: MemoryResponseDto, description: 'Proposal created.' })
  @ApiResponse({ status: 200, type: MemoryResponseDto, description: 'Equivalent retry.' })
  @ApiNotFoundResponse({ description: 'Source message is absent or belongs to another owner.' })
  @ApiConflictResponse({ description: 'Client memory identifier has different semantics.' })
  async create(
    @AuthenticatedUser() user: AuthenticatedUserContext,
    @Body() request: CreateMemoryProposalRequestDto,
    @Res({ passthrough: true }) response: Response,
  ): Promise<MemoryResponseDto> {
    try {
      const result = await this.createProposal.execute({ ownerId: user.ownerId, ...request });
      response.status(result.created ? HttpStatus.CREATED : HttpStatus.OK);
      return this.mapMemory(result.memory);
    } catch (error: unknown) {
      this.rethrowPublicError(error);
    }
  }

  @Get()
  @ApiOperation({ summary: 'List an owned personal-memory page' })
  @ApiOkResponse({ type: MemoryPageResponseDto })
  async list(
    @AuthenticatedUser() user: AuthenticatedUserContext,
    @Query() query: ListMemoriesQueryDto,
  ): Promise<MemoryPageResponseDto> {
    try {
      const page = await this.listMemories.execute({
        ownerId: user.ownerId,
        after: this.cursorCodec.decode(query.after),
        limit: query.limit,
      });
      return {
        items: page.items.map((memory) => this.mapMemory(memory)),
        nextCursor: page.nextPosition === null ? null : this.cursorCodec.encode(page.nextPosition),
      };
    } catch (error: unknown) {
      if (error instanceof BadRequestException) {
        throw error;
      }
      this.rethrowPublicError(error);
    }
  }

  @Get('export')
  @ApiOperation({ summary: 'Export all active personal memories' })
  @ApiOkResponse({ type: MemoryExportResponseDto })
  @ApiResponse({ status: 413, description: 'Synchronous memory export limit exceeded.' })
  async export(
    @AuthenticatedUser() user: AuthenticatedUserContext,
  ): Promise<MemoryExportResponseDto> {
    const result = await this.exportMemories.execute(user.ownerId);
    return {
      exportedAt: result.exportedAt.toISOString(),
      memories: result.memories.map((memory) => this.mapMemory(memory)),
    };
  }

  @Get(':memoryId')
  @ApiOperation({ summary: 'Inspect an owned personal memory' })
  @ApiParam({ name: 'memoryId', format: 'uuid' })
  @ApiOkResponse({ type: MemoryResponseDto })
  @ApiNotFoundResponse({ description: 'Memory is absent, deleted, or belongs to another owner.' })
  async get(
    @AuthenticatedUser() user: AuthenticatedUserContext,
    @Param('memoryId', new ParseUUIDPipe({ version: '4' })) memoryId: string,
  ): Promise<MemoryResponseDto> {
    try {
      return this.mapMemory(await this.getMemory.execute(memoryId, user.ownerId));
    } catch (error: unknown) {
      this.rethrowPublicError(error);
    }
  }

  @Post(':memoryId/confirm')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Confirm an owned memory proposal idempotently' })
  @ApiParam({ name: 'memoryId', format: 'uuid' })
  @ApiOkResponse({ type: MemoryResponseDto })
  @ApiNotFoundResponse({ description: 'Memory is absent, deleted, or belongs to another owner.' })
  async confirm(
    @AuthenticatedUser() user: AuthenticatedUserContext,
    @Param('memoryId', new ParseUUIDPipe({ version: '4' })) memoryId: string,
  ): Promise<MemoryResponseDto> {
    try {
      return this.mapMemory(await this.confirmMemory.execute(memoryId, user.ownerId));
    } catch (error: unknown) {
      this.rethrowPublicError(error);
    }
  }

  @Patch(':memoryId')
  @ApiOperation({ summary: 'Correct an owned personal memory with optimistic concurrency' })
  @ApiParam({ name: 'memoryId', format: 'uuid' })
  @ApiOkResponse({ type: MemoryResponseDto })
  @ApiNotFoundResponse({ description: 'Memory is absent, deleted, or belongs to another owner.' })
  @ApiConflictResponse({ description: 'Memory version is stale.' })
  async correct(
    @AuthenticatedUser() user: AuthenticatedUserContext,
    @Param('memoryId', new ParseUUIDPipe({ version: '4' })) memoryId: string,
    @Body() request: CorrectMemoryRequestDto,
  ): Promise<MemoryResponseDto> {
    try {
      return this.mapMemory(
        await this.correctMemory.execute({ memoryId, ownerId: user.ownerId, ...request }),
      );
    } catch (error: unknown) {
      this.rethrowPublicError(error);
    }
  }

  @Delete(':memoryId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete owned memory content and provenance idempotently' })
  @ApiParam({ name: 'memoryId', format: 'uuid' })
  @ApiNoContentResponse({ description: 'Memory content and provenance removed.' })
  @ApiNotFoundResponse({ description: 'Memory is absent or belongs to another owner.' })
  async remove(
    @AuthenticatedUser() user: AuthenticatedUserContext,
    @Param('memoryId', new ParseUUIDPipe({ version: '4' })) memoryId: string,
  ): Promise<void> {
    try {
      await this.deleteMemory.execute(memoryId, user.ownerId);
    } catch (error: unknown) {
      this.rethrowPublicError(error);
    }
  }

  private mapMemory(memory: Memory): MemoryResponseDto {
    return {
      id: memory.id,
      clientMemoryId: memory.clientMemoryId,
      content: memory.content,
      origin: memory.origin,
      status: memory.status,
      provenance: { ...memory.provenance },
      version: memory.version,
      createdAt: memory.createdAt.toISOString(),
      updatedAt: memory.updatedAt.toISOString(),
    };
  }

  private rethrowPublicError(error: unknown): never {
    if (error instanceof MemoryNotFoundError) {
      throw new NotFoundException({ code: 'memory_not_found', message: 'Memory not found' });
    }
    if (error instanceof MemorySourceNotFoundError) {
      throw new NotFoundException({
        code: 'memory_source_not_found',
        message: 'Memory source not found',
      });
    }
    if (error instanceof MemoryIdempotencyConflictError) {
      throw new ConflictException({
        code: 'idempotency_conflict',
        message: 'Client memory identifier conflicts with an existing memory',
      });
    }
    if (error instanceof MemoryVersionConflictError) {
      throw new ConflictException({
        code: 'memory_version_conflict',
        message: 'Memory version is stale',
      });
    }
    if (error instanceof MemoryExportTooLargeError) {
      throw new PayloadTooLargeException({
        code: 'memory_export_too_large',
        message: 'Memory export is too large for synchronous delivery',
      });
    }
    throw error;
  }
}
