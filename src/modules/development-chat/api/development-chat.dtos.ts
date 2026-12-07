import { ApiProperty } from '@nestjs/swagger';
import { IsIn, IsOptional, IsString, IsUUID, Length, Matches, ValidateIf } from 'class-validator';
import {
  DEVELOPMENT_CHAT_RUNTIME_IDS,
  type DevelopmentChatRuntimeId,
} from '../application/development-chat-runtime';

const CLIENT_RESPONSE_ID_PATTERN = /^[A-Za-z0-9_-]+$/u;

export class DevelopmentChatInferenceSelectionDto {
  @IsIn(DEVELOPMENT_CHAT_RUNTIME_IDS)
  runtimeId!: DevelopmentChatRuntimeId;
}

export class DevelopmentChatCreateResponseRequestDto extends DevelopmentChatInferenceSelectionDto {
  @IsString()
  @Length(1, 128)
  @Matches(CLIENT_RESPONSE_ID_PATTERN)
  clientResponseId!: string;

  @IsUUID('4')
  sourceMessageId!: string;
}

export class DevelopmentChatContextRequestDto {
  @IsOptional()
  @IsUUID('4')
  conversationId?: string;

  @IsOptional()
  @IsUUID('4')
  sourceMessageId?: string;

  @ApiProperty({ required: false, minLength: 1, maxLength: 10_000 })
  @ValidateIf(
    (request: DevelopmentChatContextRequestDto) =>
      request.message !== undefined || request.sourceMessageId === undefined,
  )
  @IsString()
  @Length(1, 10_000)
  @Matches(/\S/u, { message: 'message must contain a non-whitespace character' })
  message?: string;

  @IsIn(DEVELOPMENT_CHAT_RUNTIME_IDS)
  runtimeId!: DevelopmentChatRuntimeId;
}
