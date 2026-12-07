import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  Get,
  HttpStatus,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Post,
  Res,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiBody,
  ApiConflictResponse,
  ApiConsumes,
  ApiCreatedResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiProperty,
  ApiResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { IsString, Length, Matches } from 'class-validator';
import type { Response } from 'express';

import { AuthenticatedUser } from '../../identity/api/authenticated-user';
import { OwnerAuthenticationGuard } from '../../identity/api/owner-authentication.guard';
import type { AuthenticatedUserContext } from '../../identity/application/authenticated-user-context';
import { ConversationNotFoundError } from '../application/conversation.errors';
import { CreateImageAttachmentUseCase } from '../application/create-image-attachment.use-case';
import { GetImageAttachmentUseCase } from '../application/get-image-attachment.use-case';
import {
  ImageAttachmentIdempotencyConflictError,
  ImageAttachmentNotFoundError,
} from '../application/image-attachment.errors';
import type { ImageAttachmentMediaType } from '../domain/image-attachment';

const IMAGE_BYTES_MAX = 8 * 1024 * 1024;

class CreateImageAttachmentRequestDto {
  @ApiProperty({ minLength: 1, maxLength: 128 })
  @IsString()
  @Length(1, 128)
  @Matches(/^[A-Za-z0-9_-]+$/u)
  clientAttachmentId!: string;
}

class ImageAttachmentResponseDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) conversationId!: string;
  @ApiProperty({ enum: ['image/jpeg', 'image/png', 'image/webp'] }) mediaType!: string;
  @ApiProperty() byteLength!: number;
  @ApiProperty({ format: 'date-time' }) createdAt!: string;
}

interface UploadedImage {
  buffer: Buffer;
  mimetype: string;
  size: number;
}

@ApiTags('conversation image attachments')
@ApiBearerAuth()
@UseGuards(OwnerAuthenticationGuard)
@ApiUnauthorizedResponse({ description: 'Authentication context is missing or invalid.' })
@Controller('conversations/:conversationId/image-attachments')
export class ImageAttachmentsController {
  constructor(
    private readonly createAttachment: CreateImageAttachmentUseCase,
    private readonly getAttachment: GetImageAttachmentUseCase,
  ) {}

  @Post()
  @UseInterceptors(FileInterceptor('image', { limits: { fileSize: IMAGE_BYTES_MAX, files: 1 } }))
  @ApiConsumes('multipart/form-data')
  @ApiOperation({ summary: 'Upload one private image for an owned conversation' })
  @ApiParam({ name: 'conversationId', format: 'uuid' })
  @ApiBody({
    schema: {
      type: 'object',
      required: ['clientAttachmentId', 'image'],
      properties: {
        clientAttachmentId: { type: 'string', minLength: 1, maxLength: 128 },
        image: { type: 'string', format: 'binary' },
      },
    },
  })
  @ApiCreatedResponse({ type: ImageAttachmentResponseDto })
  @ApiResponse({ status: 200, type: ImageAttachmentResponseDto, description: 'Equivalent retry.' })
  @ApiBadRequestResponse({ description: 'Image content or multipart fields are invalid.' })
  @ApiNotFoundResponse({ description: 'Conversation is absent or belongs to another owner.' })
  @ApiConflictResponse({ description: 'Client attachment identifier has different semantics.' })
  async create(
    @AuthenticatedUser() user: AuthenticatedUserContext,
    @Param('conversationId', new ParseUUIDPipe({ version: '4' })) conversationId: string,
    @Body() request: CreateImageAttachmentRequestDto,
    @UploadedFile() upload: UploadedImage | undefined,
    @Res({ passthrough: true }) response: Response,
  ): Promise<ImageAttachmentResponseDto> {
    try {
      const file = validateImage(upload);
      const result = await this.createAttachment.execute({
        ownerId: user.ownerId,
        conversationId,
        clientAttachmentId: request.clientAttachmentId,
        mediaType: file.mediaType,
        bytes: file.bytes,
      });
      response.status(result.created ? HttpStatus.CREATED : HttpStatus.OK);
      return {
        id: result.attachment.id,
        conversationId: result.attachment.conversationId,
        mediaType: result.attachment.mediaType,
        byteLength: result.attachment.byteLength,
        createdAt: result.attachment.createdAt.toISOString(),
      };
    } catch (error: unknown) {
      this.rethrow(error);
    }
  }

  @Get(':attachmentId/content')
  @ApiOperation({ summary: 'Read private image bytes for an owned conversation attachment' })
  @ApiParam({ name: 'conversationId', format: 'uuid' })
  @ApiParam({ name: 'attachmentId', format: 'uuid' })
  @ApiOkResponse({ description: 'Original image bytes.' })
  @ApiNotFoundResponse({ description: 'Attachment is absent or belongs to another owner.' })
  async content(
    @AuthenticatedUser() user: AuthenticatedUserContext,
    @Param('conversationId', new ParseUUIDPipe({ version: '4' })) conversationId: string,
    @Param('attachmentId', new ParseUUIDPipe({ version: '4' })) attachmentId: string,
    @Res() response: Response,
  ): Promise<void> {
    try {
      const attachment = await this.getAttachment.execute(
        attachmentId,
        conversationId,
        user.ownerId,
      );
      response.setHeader('Content-Type', attachment.mediaType);
      response.setHeader('Cache-Control', 'private, no-store');
      response.setHeader('Content-Length', String(attachment.byteLength));
      let cleared = false;
      const clearBytes = (): void => {
        if (cleared) return;
        cleared = true;
        attachment.bytes.fill(0);
      };
      response.once('finish', clearBytes);
      response.once('close', clearBytes);
      response.end(attachment.bytes);
    } catch (error: unknown) {
      this.rethrow(error);
    }
  }

  private rethrow(error: unknown): never {
    if (
      error instanceof ConversationNotFoundError ||
      error instanceof ImageAttachmentNotFoundError
    ) {
      throw new NotFoundException({
        code: 'image_attachment_not_found',
        message: 'Image attachment not found',
      });
    }
    if (error instanceof ImageAttachmentIdempotencyConflictError) {
      throw new ConflictException({
        code: 'idempotency_conflict',
        message: 'Client attachment identifier conflicts with an existing attachment',
      });
    }
    throw error;
  }
}

function validateImage(upload: UploadedImage | undefined): {
  mediaType: ImageAttachmentMediaType;
  bytes: Buffer;
} {
  if (upload === undefined || upload.size === 0 || upload.size > IMAGE_BYTES_MAX) {
    throw new BadRequestException({
      code: 'invalid_image',
      message: 'A supported image is required',
    });
  }
  const mediaType = upload.mimetype as ImageAttachmentMediaType;
  const valid =
    (mediaType === 'image/jpeg' && upload.buffer[0] === 0xff && upload.buffer[1] === 0xd8) ||
    (mediaType === 'image/png' &&
      upload.buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) ||
    (mediaType === 'image/webp' &&
      upload.buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
      upload.buffer.subarray(8, 12).toString('ascii') === 'WEBP');
  if (!valid) {
    upload.buffer.fill(0);
    throw new BadRequestException({
      code: 'invalid_image',
      message: 'Image type and content do not match',
    });
  }
  return { mediaType, bytes: upload.buffer };
}
