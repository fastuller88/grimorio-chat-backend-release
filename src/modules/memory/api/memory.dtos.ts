import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Matches,
  Max,
  Min,
} from 'class-validator';

const CLIENT_MEMORY_ID_PATTERN = /^[A-Za-z0-9_-]+$/u;

export class CreateMemoryProposalRequestDto {
  @ApiProperty({ example: 'memory-proposal-01', minLength: 1, maxLength: 128 })
  @IsString()
  @Length(1, 128)
  @Matches(CLIENT_MEMORY_ID_PATTERN)
  clientMemoryId!: string;

  @ApiProperty({ example: 'The user prefers concise explanations.', minLength: 1, maxLength: 4000 })
  @IsString()
  @Length(1, 4_000)
  @Matches(/\S/u, { message: 'content must contain a non-whitespace character' })
  content!: string;

  @ApiProperty({ enum: ['user_statement', 'model_inference'] })
  @IsEnum(['user_statement', 'model_inference'])
  origin!: 'user_statement' | 'model_inference';

  @ApiProperty({ format: 'uuid' })
  @IsUUID('4')
  sourceConversationId!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID('4')
  sourceMessageId!: string;
}

export class CorrectMemoryRequestDto {
  @ApiProperty({
    example: 'The user prefers concise technical explanations.',
    minLength: 1,
    maxLength: 4000,
  })
  @IsString()
  @Length(1, 4_000)
  @Matches(/\S/u, { message: 'content must contain a non-whitespace character' })
  content!: string;

  @ApiProperty({ type: Number, minimum: 1 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  expectedVersion!: number;
}

export class ListMemoriesQueryDto {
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

export class MemoryProvenanceResponseDto {
  @ApiProperty({ format: 'uuid' })
  conversationId!: string;

  @ApiProperty({ format: 'uuid' })
  messageId!: string;
}

export class MemoryResponseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  clientMemoryId!: string;

  @ApiProperty()
  content!: string;

  @ApiProperty({ enum: ['user_statement', 'model_inference'] })
  origin!: 'user_statement' | 'model_inference';

  @ApiProperty({ enum: ['proposed', 'confirmed'] })
  status!: 'proposed' | 'confirmed';

  @ApiProperty({ type: MemoryProvenanceResponseDto })
  provenance!: MemoryProvenanceResponseDto;

  @ApiProperty({ type: Number, minimum: 1 })
  version!: number;

  @ApiProperty({ format: 'date-time' })
  createdAt!: string;

  @ApiProperty({ format: 'date-time' })
  updatedAt!: string;
}

export class MemoryPageResponseDto {
  @ApiProperty({ type: [MemoryResponseDto] })
  items!: MemoryResponseDto[];

  @ApiProperty({ nullable: true, type: String })
  nextCursor!: string | null;
}

export class MemoryExportResponseDto {
  @ApiProperty({ format: 'date-time' })
  exportedAt!: string;

  @ApiProperty({ type: [MemoryResponseDto] })
  memories!: MemoryResponseDto[];
}
