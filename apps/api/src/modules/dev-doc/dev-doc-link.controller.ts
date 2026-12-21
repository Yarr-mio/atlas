import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  Post,
  UseGuards,
} from '@nestjs/common';
import type {
  DevDocBacklinkList,
  DevDocExternalLink,
  DevDocExternalLinkList,
} from '@polaris/schema';
import { CurrentSession, SessionGuard } from '@/modules/auth/session.guard.ts';
import type { ActiveSession } from '@/modules/auth/session.service.ts';
import { DevDocLinkService } from '@/modules/dev-doc/dev-doc-link.service.ts';
import {
  AddDevDocExternalLinkDto,
  DevDocExternalLinkParamDto,
  DevDocParamDto,
} from '@/modules/dev-doc/dto.ts';

/** D01 오른쪽 패널: 백링크(D-5) · PR · 이슈(D-6) */
@Controller('workspaces/:ws/projects/:projectKey/dev-docs/:devDocId')
@UseGuards(SessionGuard)
export class DevDocLinkController {
  private readonly links: DevDocLinkService;

  constructor(@Inject(DevDocLinkService) links: DevDocLinkService) {
    this.links = links;
  }

  @Get('backlinks')
  backlinks(
    @CurrentSession() session: ActiveSession,
    @Param() params: DevDocParamDto,
  ): Promise<DevDocBacklinkList> {
    return this.links.backlinks(session.userId, params);
  }

  @Get('external-links')
  externalLinks(
    @CurrentSession() session: ActiveSession,
    @Param() params: DevDocParamDto,
  ): Promise<DevDocExternalLinkList> {
    return this.links.externalLinks(session.userId, params);
  }

  @Post('external-links')
  addExternalLink(
    @CurrentSession() session: ActiveSession,
    @Param() params: DevDocParamDto,
    @Body() body: AddDevDocExternalLinkDto,
  ): Promise<DevDocExternalLink> {
    return this.links.addExternalLink(session.userId, params, body);
  }

  @Delete('external-links/:linkId')
  @HttpCode(HttpStatus.NO_CONTENT)
  removeExternalLink(
    @CurrentSession() session: ActiveSession,
    @Param() params: DevDocExternalLinkParamDto,
  ): Promise<void> {
    return this.links.removeExternalLink(session.userId, params);
  }
}
