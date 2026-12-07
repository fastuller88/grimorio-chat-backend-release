import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Matches,
  Max,
  Min,
  ValidateIf,
} from 'class-validator';

const CLIENT_MESSAGE_ID_PATTERN = /^[A-Za-z0-9_-]+$/u;
const CLIENT_RESPONSE_ID_PATTERN = /^[A-Za-z0-9_-]+$/u;

export class CreateConversationRequestDto {}

export class BootstrapRequestDto {}

export class AppendUserMessageRequestDto {
  @ApiProperty({ example: 'ios-message-01', minLength: 1, maxLength: 128 })
  @IsString()
  @Length(1, 128)
  @Matches(CLIENT_MESSAGE_ID_PATTERN)
  clientMessageId!: string;

  @ApiProperty({
    required: false,
    example: 'Help me organize my notes.',
    minLength: 1,
    maxLength: 10000,
    description: 'Optional only when imageAttachmentId is present.',
  })
  @ValidateIf(
    (request: AppendUserMessageRequestDto) =>
      request.content !== undefined || request.imageAttachmentId === undefined,
  )
  @IsString()
  @Length(1, 10_000)
  @Matches(/\S/u, { message: 'content must contain a non-whitespace character' })
  content?: string;

  @ApiProperty({ required: false, format: 'uuid' })
  @IsOptional()
  @IsUUID('4')
  imageAttachmentId?: string;
}

export class ListMessagesQueryDto {
  @ApiProperty({ required: false, description: 'Opaque pagination cursor.' })
  @IsOptional()
  @IsString()
  after?: string;

  @ApiProperty({ type: Number, required: false, default: 50, minimum: 1, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit = 50;
}

export class ListConversationsQueryDto extends ListMessagesQueryDto {}

export class ConversationResponseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'date-time' })
  createdAt!: string;

  @ApiProperty({ format: 'date-time' })
  updatedAt!: string;
}

export class ConversationPageResponseDto {
  @ApiProperty({ type: [ConversationResponseDto] })
  items!: ConversationResponseDto[];

  @ApiProperty({ nullable: true, type: String })
  nextCursor!: string | null;
}
export class TimelineItemResponseDto {
  @ApiProperty() id!: string;
  @ApiProperty() conversationId!: string;
  @ApiProperty({ enum: ['user', 'assistant'] }) role!: 'user' | 'assistant';
  @ApiProperty({ nullable: true, type: String }) content!: string | null;
  @ApiProperty({ required: false, nullable: true })
  imageAttachment!: { id: string; mediaType: string; byteLength: number } | null;
  @ApiProperty({ enum: ['completed', 'failed', 'cancelled'] }) status!:
    'completed' | 'failed' | 'cancelled';
  @ApiProperty({ description: 'Whether this completed assistant response is saved by the owner.' })
  saved!: boolean;
  @ApiProperty({ format: 'date-time' }) createdAt!: string;
}
export class TimelinePageResponseDto {
  @ApiProperty({ type: [TimelineItemResponseDto] }) items!: TimelineItemResponseDto[];
  @ApiProperty({ nullable: true, type: String }) nextCursor!: string | null;
}
export class TimelineContextQueryDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID('4')
  responseId!: string;

  @ApiProperty({ required: false, description: 'Opaque directional continuation cursor.' })
  @IsOptional()
  @IsString()
  cursor?: string;

  @ApiProperty({ type: Number, required: false, default: 20, minimum: 1, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit = 20;
}
export class TimelineContextResponseDto {
  @ApiProperty({ type: [TimelineItemResponseDto] }) items!: TimelineItemResponseDto[];
  @ApiProperty({ format: 'uuid' }) anchorId!: string;
  @ApiProperty({ nullable: true, type: String }) olderCursor!: string | null;
  @ApiProperty({ nullable: true, type: String }) newerCursor!: string | null;
}

export class UserMessageResponseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  conversationId!: string;

  @ApiProperty()
  clientMessageId!: string;

  @ApiProperty({ enum: ['user'] })
  role!: 'user';

  @ApiProperty({ nullable: true, type: String })
  content!: string | null;

  @ApiProperty({ required: false, nullable: true })
  imageAttachment!: { id: string; mediaType: string; byteLength: number } | null;

  @ApiProperty({ format: 'date-time' })
  createdAt!: string;
}

export class MessagePageResponseDto {
  @ApiProperty({ type: [UserMessageResponseDto] })
  items!: UserMessageResponseDto[];

  @ApiProperty({ nullable: true, type: String })
  nextCursor!: string | null;
}

export class CreateAssistantResponseRequestDto {
  @ApiProperty({ example: 'ios-response-01', minLength: 1, maxLength: 128 })
  @IsString()
  @Length(1, 128)
  @Matches(CLIENT_RESPONSE_ID_PATTERN)
  clientResponseId!: string;

  @ApiProperty({
    format: 'uuid',
    description: 'Owned user message that this response must answer.',
  })
  @IsUUID('4')
  sourceMessageId!: string;
}

export class AssistantResponseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  conversationId!: string;

  @ApiProperty()
  clientResponseId!: string;

  @ApiProperty({ format: 'uuid' })
  sourceMessageId!: string;

  @ApiProperty({ enum: ['pending', 'in_progress', 'completed', 'failed', 'cancelled'] })
  status!: 'pending' | 'in_progress' | 'completed' | 'failed' | 'cancelled';

  @ApiProperty({ nullable: true, type: String })
  content!: string | null;

  @ApiProperty({ minimum: 0 })
  sequence!: number;

  @ApiProperty({ nullable: true, enum: ['generation_failed'] })
  failureCode!: 'generation_failed' | null;

  @ApiProperty({ format: 'date-time' })
  createdAt!: string;

  @ApiProperty({ nullable: true, type: String, format: 'date-time' })
  startedAt!: string | null;

  @ApiProperty({ nullable: true, type: String, format: 'date-time' })
  finishedAt!: string | null;

  @ApiProperty({ description: 'Whether this completed response is saved by the owner.' })
  saved!: boolean;
}

export class SavedResponseStateDto {
  @ApiProperty({ format: 'uuid' }) responseId!: string;
  @ApiProperty({ format: 'uuid' }) conversationId!: string;
  @ApiProperty() saved!: boolean;
  @ApiProperty({ nullable: true, type: String, format: 'date-time' }) savedAt!: string | null;
}

export class ListSavedResponsesQueryDto extends ListMessagesQueryDto {}

export class SavedResponseItemDto {
  @ApiProperty({ format: 'uuid' }) responseId!: string;
  @ApiProperty({ format: 'uuid' }) conversationId!: string;
  @ApiProperty() content!: string;
  @ApiProperty({ format: 'date-time' }) createdAt!: string;
  @ApiProperty({ format: 'date-time' }) savedAt!: string;
}

export class SavedResponsePageDto {
  @ApiProperty({ type: [SavedResponseItemDto] }) items!: SavedResponseItemDto[];
  @ApiProperty({ nullable: true, type: String }) nextCursor!: string | null;
}

export class BootstrapResponseDto {
  @ApiProperty({ type: ConversationResponseDto })
  conversation!: ConversationResponseDto;

  @ApiProperty({ type: TimelinePageResponseDto })
  timeline!: TimelinePageResponseDto;

  @ApiProperty({ nullable: true, type: AssistantResponseDto })
  activeResponse!: AssistantResponseDto | null;
}
