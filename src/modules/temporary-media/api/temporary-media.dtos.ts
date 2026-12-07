import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, Matches, MaxLength } from 'class-validator';

export class AudioTranscriptionRequestDto {
  @ApiProperty({ minLength: 1, maxLength: 128 })
  @IsString()
  @Matches(/^[A-Za-z0-9._:-]{1,128}$/u)
  clientTranscriptionId!: string;

  @ApiPropertyOptional({ example: 'es' })
  @IsOptional()
  @IsString()
  @Matches(/^[a-z]{2,3}(?:-[a-z0-9]{2,8})?$/u)
  language?: string;
}

export class ImageInterpretationRequestDto {
  @ApiProperty({ minLength: 1, maxLength: 128 })
  @IsString()
  @Matches(/^[A-Za-z0-9._:-]{1,128}$/u)
  clientInterpretationId!: string;

  @ApiPropertyOptional({ maxLength: 500 })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  instruction?: string;
}

export class TemporaryMediaTextResponseDto {
  @ApiProperty()
  text!: string;
}
