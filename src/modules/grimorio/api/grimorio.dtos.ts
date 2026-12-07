import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Matches,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';

const CLIENT_ID = /^[A-Za-z0-9_-]+$/u;
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/u;

export class CreateKnowledgeDocumentDto {
  @ApiProperty() @IsString() @Length(1, 128) @Matches(CLIENT_ID) clientDocumentId!: string;
  @ApiProperty() @IsString() @Length(1, 128) @Matches(SLUG) slug!: string;
}

export class KnowledgeSectionDto {
  @ApiProperty() @IsString() @Length(1, 200) @Matches(/\S/u) heading!: string;
  @ApiProperty() @IsString() @Length(1, 10_000) @Matches(/\S/u) content!: string;
}

export class CreateKnowledgeVersionDto {
  @ApiProperty() @IsString() @Length(1, 128) @Matches(CLIENT_ID) clientVersionId!: string;
  @ApiProperty() @IsString() @Length(1, 200) @Matches(/\S/u) title!: string;
  @ApiProperty({ type: [KnowledgeSectionDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(20)
  @ValidateNested({ each: true })
  @Type(() => KnowledgeSectionDto)
  sections!: KnowledgeSectionDto[];
  @ApiProperty({ type: [String] })
  @IsArray()
  @ArrayMaxSize(50)
  @IsString({ each: true })
  tags!: string[];
  @ApiProperty({ type: [String] })
  @IsArray()
  @ArrayMaxSize(50)
  @IsString({ each: true })
  aliases!: string[];
}

export class CreateGrimorioReleaseDto {
  @ApiProperty() @IsString() @Length(1, 128) @Matches(CLIENT_ID) clientReleaseId!: string;
  @ApiProperty({ type: [String] })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(100)
  @IsUUID('4', { each: true })
  versionIds!: string[];
}

export class RetrievalPreviewDto {
  @ApiProperty() @IsString() @Length(1, 2_000) @Matches(/\S/u) query!: string;
  @ApiProperty({ required: false, default: 5, minimum: 1, maximum: 10 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(10)
  limit = 5;
  @ApiProperty({ required: false, default: 2000, minimum: 1, maximum: 4000 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(4_000)
  tokenBudget = 2_000;
  @ApiProperty({ required: false, format: 'uuid' }) @IsOptional() @IsUUID('4') releaseId?: string;
}

export class KnowledgeDocumentResponseDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() clientDocumentId!: string;
  @ApiProperty() slug!: string;
  @ApiProperty({ format: 'date-time' }) createdAt!: string;
}

export class KnowledgeVersionResponseDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() clientVersionId!: string;
  @ApiProperty({ format: 'uuid' }) documentId!: string;
  @ApiProperty() version!: number;
  @ApiProperty() title!: string;
  @ApiProperty() sourceChecksum!: string;
  @ApiProperty({ type: [String] }) tags!: string[];
  @ApiProperty({ type: [String] }) aliases!: string[];
  @ApiProperty() chunkCount!: number;
  @ApiProperty({ format: 'date-time' }) createdAt!: string;
}

export class GrimorioReleaseResponseDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() clientReleaseId!: string;
  @ApiProperty({ type: [String], format: 'uuid' }) versionIds!: string[];
  @ApiProperty({ enum: ['draft', 'published', 'superseded'] })
  status!: 'draft' | 'published' | 'superseded';
  @ApiProperty({ format: 'date-time' }) createdAt!: string;
  @ApiProperty({ format: 'date-time', nullable: true }) publishedAt!: string | null;
}

export class CurrentGrimorioReleaseResponseDto {
  @ApiProperty({ format: 'uuid' }) releaseId!: string;
  @ApiProperty() revision!: number;
  @ApiProperty({ format: 'date-time' }) activatedAt!: string;
}

export class RetrievedKnowledgeChunkResponseDto {
  @ApiProperty({ format: 'uuid' }) releaseId!: string;
  @ApiProperty({ format: 'uuid' }) documentVersionId!: string;
  @ApiProperty({ format: 'uuid' }) chunkId!: string;
  @ApiProperty({ type: [String] }) headingPath!: string[];
  @ApiProperty() ordinal!: number;
  @ApiProperty() content!: string;
  @ApiProperty() estimatedTokens!: number;
}

export class RetrievalPreviewResponseDto {
  @ApiProperty({ format: 'uuid', nullable: true }) releaseId!: string | null;
  @ApiProperty({ type: [RetrievedKnowledgeChunkResponseDto] })
  chunks!: RetrievedKnowledgeChunkResponseDto[];
}
