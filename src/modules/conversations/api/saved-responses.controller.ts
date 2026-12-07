import {
  BadRequestException,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { AuthenticatedUser } from '../../identity/api/authenticated-user';
import { OwnerAuthenticationGuard } from '../../identity/api/owner-authentication.guard';
import type { AuthenticatedUserContext } from '../../identity/application/authenticated-user-context';
import { ListSavedResponsesUseCase } from '../application/list-saved-responses.use-case';
import { ListSavedResponsesQueryDto, SavedResponsePageDto } from './conversation.dtos';
import { SavedResponseCursorCodec } from './saved-response-cursor.codec';

@ApiTags('saved responses')
@ApiBearerAuth()
@UseGuards(OwnerAuthenticationGuard)
@ApiUnauthorizedResponse({ description: 'Authentication context is missing or invalid.' })
@ApiBadRequestResponse({ description: 'Request validation failed.' })
@Controller('saved-responses')
export class SavedResponsesController {
  constructor(
    private readonly listSaved: ListSavedResponsesUseCase,
    private readonly cursor: SavedResponseCursorCodec,
  ) {}

  @Get()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'List saved completed assistant responses, newest saved first' })
  @ApiOkResponse({ type: SavedResponsePageDto })
  async list(
    @AuthenticatedUser() user: AuthenticatedUserContext,
    @Query() query: ListSavedResponsesQueryDto,
  ): Promise<SavedResponsePageDto> {
    try {
      const page = await this.listSaved.execute(
        user.ownerId,
        this.cursor.decode(query.after),
        query.limit,
      );
      return {
        items: page.items.map((item) => ({
          ...item,
          createdAt: item.createdAt.toISOString(),
          savedAt: item.savedAt.toISOString(),
        })),
        nextCursor: page.nextPosition === null ? null : this.cursor.encode(page.nextPosition),
      };
    } catch (error: unknown) {
      if (error instanceof BadRequestException) throw error;
      throw error;
    }
  }
}
