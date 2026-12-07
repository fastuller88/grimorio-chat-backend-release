import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  HttpCode,
  HttpStatus,
  Post,
  ServiceUnavailableException,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiBody,
  ApiConsumes,
  ApiConflictResponse,
  ApiOkResponse,
  ApiOperation,
  ApiServiceUnavailableResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';

import { AuthenticatedUser } from '../../identity/api/authenticated-user';
import { OwnerAuthenticationGuard } from '../../identity/api/owner-authentication.guard';
import type { AuthenticatedUserContext } from '../../identity/application/authenticated-user-context';
import {
  TemporaryMediaEmptyResultError,
  TemporaryMediaIdempotencyConflictError,
  TemporaryMediaProcessingError,
  TemporaryMediaUnavailableError,
} from '../application/temporary-media.errors';
import {
  InterpretImageUseCase,
  TranscribeAudioUseCase,
} from '../application/process-temporary-media.use-case';
import type { TemporaryMediaFile } from '../application/temporary-media.ports';
import {
  AudioTranscriptionRequestDto,
  ImageInterpretationRequestDto,
  TemporaryMediaTextResponseDto,
} from './temporary-media.dtos';

interface UploadedMemoryFile {
  buffer: Buffer;
  mimetype: string;
  originalname: string;
  size: number;
}

const AUDIO_BYTES_MAX = 10 * 1024 * 1024;
const IMAGE_BYTES_MAX = 8 * 1024 * 1024;

@ApiTags('temporary media')
@ApiBearerAuth()
@UseGuards(OwnerAuthenticationGuard)
@ApiUnauthorizedResponse({ description: 'Authentication context is missing or invalid.' })
@ApiBadRequestResponse({ description: 'Multipart fields or file content are invalid.' })
@ApiConflictResponse({ description: 'The client identifier was reused with different input.' })
@ApiServiceUnavailableResponse({ description: 'Temporary media processing is unavailable.' })
@Controller()
export class TemporaryMediaController {
  constructor(
    private readonly transcribeAudio: TranscribeAudioUseCase,
    private readonly interpretImage: InterpretImageUseCase,
  ) {}

  @Post('audio-transcriptions')
  @HttpCode(HttpStatus.OK)
  @UseInterceptors(FileInterceptor('audio', { limits: { fileSize: AUDIO_BYTES_MAX, files: 1 } }))
  @ApiConsumes('multipart/form-data')
  @ApiOperation({ summary: 'Convert one temporary audio recording into editable text' })
  @ApiBody({
    schema: {
      type: 'object',
      required: ['audio', 'clientTranscriptionId'],
      properties: {
        audio: { type: 'string', format: 'binary' },
        clientTranscriptionId: { type: 'string', minLength: 1, maxLength: 128 },
        language: { type: 'string', example: 'es' },
      },
    },
  })
  @ApiOkResponse({ type: TemporaryMediaTextResponseDto })
  async createAudioTranscription(
    @AuthenticatedUser() user: AuthenticatedUserContext,
    @Body() request: AudioTranscriptionRequestDto,
    @UploadedFile() upload: UploadedMemoryFile | undefined,
  ): Promise<TemporaryMediaTextResponseDto> {
    const file = validateAudio(upload);
    return this.mapErrors(() =>
      this.transcribeAudio.execute({
        ownerId: user.ownerId,
        clientRequestId: request.clientTranscriptionId,
        file,
        ...(request.language === undefined ? {} : { language: request.language }),
      }),
    );
  }

  @Post('image-interpretations')
  @HttpCode(HttpStatus.OK)
  @UseInterceptors(FileInterceptor('image', { limits: { fileSize: IMAGE_BYTES_MAX, files: 1 } }))
  @ApiConsumes('multipart/form-data')
  @ApiOperation({ summary: 'Convert one temporary image into editable descriptive text' })
  @ApiBody({
    schema: {
      type: 'object',
      required: ['image', 'clientInterpretationId'],
      properties: {
        image: { type: 'string', format: 'binary' },
        clientInterpretationId: { type: 'string', minLength: 1, maxLength: 128 },
        instruction: { type: 'string', maxLength: 500 },
      },
    },
  })
  @ApiOkResponse({ type: TemporaryMediaTextResponseDto })
  async createImageInterpretation(
    @AuthenticatedUser() user: AuthenticatedUserContext,
    @Body() request: ImageInterpretationRequestDto,
    @UploadedFile() upload: UploadedMemoryFile | undefined,
  ): Promise<TemporaryMediaTextResponseDto> {
    const file = validateImage(upload);
    return this.mapErrors(() =>
      this.interpretImage.execute({
        ownerId: user.ownerId,
        clientRequestId: request.clientInterpretationId,
        file,
        ...(request.instruction === undefined ? {} : { instruction: request.instruction }),
      }),
    );
  }

  private async mapErrors(
    execute: () => Promise<TemporaryMediaTextResponseDto>,
  ): Promise<TemporaryMediaTextResponseDto> {
    try {
      return await execute();
    } catch (error: unknown) {
      if (error instanceof TemporaryMediaIdempotencyConflictError) {
        throw new ConflictException({
          code: 'idempotency_conflict',
          message: 'Client media request identifier has already been used with different input',
        });
      }
      if (error instanceof TemporaryMediaProcessingError) {
        throw new ConflictException({
          code: 'media_processing_in_progress',
          message: 'Media processing is still in progress',
        });
      }
      if (
        error instanceof TemporaryMediaUnavailableError ||
        error instanceof TemporaryMediaEmptyResultError
      ) {
        throw new ServiceUnavailableException({
          code: 'media_processing_unavailable',
          message: 'Media processing is unavailable',
        });
      }
      throw error;
    }
  }
}

function validateAudio(upload: UploadedMemoryFile | undefined): TemporaryMediaFile {
  const file = requireFile(upload, 'audio');
  const signatures: Record<string, (bytes: Buffer) => boolean> = {
    'audio/mpeg': (bytes) => bytes.subarray(0, 3).toString('ascii') === 'ID3' || bytes[0] === 0xff,
    'audio/wav': (bytes) => bytes.subarray(0, 4).toString('ascii') === 'RIFF',
    'audio/x-wav': (bytes) => bytes.subarray(0, 4).toString('ascii') === 'RIFF',
    'audio/webm': (bytes) => bytes.subarray(0, 4).equals(Buffer.from([0x1a, 0x45, 0xdf, 0xa3])),
    'audio/ogg': (bytes) => bytes.subarray(0, 4).toString('ascii') === 'OggS',
    'audio/mp4': (bytes) => bytes.subarray(4, 8).toString('ascii') === 'ftyp',
    'audio/x-m4a': (bytes) => bytes.subarray(4, 8).toString('ascii') === 'ftyp',
  };
  const matchesSignature = signatures[file.mimetype];
  if (matchesSignature === undefined || !matchesSignature(file.buffer)) {
    throw invalidFile('audio');
  }
  return toTemporaryFile(file);
}

function validateImage(upload: UploadedMemoryFile | undefined): TemporaryMediaFile {
  const file = requireFile(upload, 'image');
  const valid =
    (file.mimetype === 'image/jpeg' && file.buffer[0] === 0xff && file.buffer[1] === 0xd8) ||
    (file.mimetype === 'image/png' &&
      file.buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) ||
    (file.mimetype === 'image/webp' &&
      file.buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
      file.buffer.subarray(8, 12).toString('ascii') === 'WEBP');
  if (!valid) throw invalidFile('image');
  return toTemporaryFile(file);
}

function requireFile(upload: UploadedMemoryFile | undefined, field: string): UploadedMemoryFile {
  if (upload === undefined || upload.size === 0 || upload.buffer.length === 0) {
    throw new BadRequestException({
      code: `invalid_${field}`,
      message: `${capitalize(field)} file is required`,
    });
  }
  return upload;
}

function invalidFile(field: 'audio' | 'image'): BadRequestException {
  return new BadRequestException({
    code: `invalid_${field}`,
    message: `${capitalize(field)} file type is invalid`,
  });
}

function toTemporaryFile(file: UploadedMemoryFile): TemporaryMediaFile {
  return {
    bytes: file.buffer,
    mimeType: file.mimetype,
    filename: safeProviderFilename(file.mimetype),
  };
}

function capitalize(value: string): string {
  return value.length === 0 ? value : value.charAt(0).toUpperCase() + value.slice(1);
}

function safeProviderFilename(mimeType: string): string {
  const extensions: Record<string, string> = {
    'audio/mpeg': 'mp3',
    'audio/wav': 'wav',
    'audio/x-wav': 'wav',
    'audio/webm': 'webm',
    'audio/ogg': 'ogg',
    'audio/mp4': 'm4a',
    'audio/x-m4a': 'm4a',
    'image/jpeg': 'jpg',
    'image/png': 'png',
    'image/webp': 'webp',
  };
  return `temporary-media.${extensions[mimeType] ?? 'bin'}`;
}
