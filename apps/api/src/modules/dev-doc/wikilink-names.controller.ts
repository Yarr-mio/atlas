import { Controller, Get, Inject, Param, UseGuards } from '@nestjs/common';
import type { WikilinkNames } from '@polaris/schema';
import { CurrentSession, SessionGuard } from '@/modules/auth/session.guard.ts';
import type { ActiveSession } from '@/modules/auth/session.service.ts';
import { DevDocProjectParamDto } from '@/modules/dev-doc/dto.ts';
import { WikilinkNamesService } from '@/modules/dev-doc/wikilink-names.service.ts';

/** `[[고정 문서#이름]]`으로 가리킬 수 있는 이름 목록 */
@Controller('workspaces/:ws/projects/:projectKey/wikilink-names')
@UseGuards(SessionGuard)
export class WikilinkNamesController {
  private readonly names: WikilinkNamesService;

  constructor(@Inject(WikilinkNamesService) names: WikilinkNamesService) {
    this.names = names;
  }

  @Get()
  list(
    @CurrentSession() session: ActiveSession,
    @Param() params: DevDocProjectParamDto,
  ): Promise<WikilinkNames> {
    return this.names.list(session.userId, params);
  }
}
