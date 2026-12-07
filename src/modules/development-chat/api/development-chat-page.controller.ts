import { Controller, Get, Header, UseGuards } from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';

import {
  developmentChatPage,
  developmentChatScript,
  developmentChatStyles,
} from './development-chat.assets';
import { DevelopmentChatGuard } from './development-chat.guard';

export const DEVELOPMENT_CHAT_CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  "base-uri 'self'",
  "object-src 'none'",
  "frame-ancestors 'none'",
  "img-src 'self' data: blob:",
  "media-src 'self' blob:",
  "script-src 'self'",
  "style-src 'self'",
  "form-action 'self'",
].join('; ');

@ApiExcludeController()
@UseGuards(DevelopmentChatGuard)
@Controller('dev-chat')
export class DevelopmentChatPageController {
  @Get()
  @Header('Content-Type', 'text/html; charset=utf-8')
  @Header('Content-Security-Policy', DEVELOPMENT_CHAT_CONTENT_SECURITY_POLICY)
  page(): string {
    return developmentChatPage;
  }

  @Get('app.js')
  @Header('Content-Type', 'application/javascript; charset=utf-8')
  script(): string {
    return developmentChatScript;
  }

  @Get('styles.css')
  @Header('Content-Type', 'text/css; charset=utf-8')
  styles(): string {
    return developmentChatStyles;
  }
}
