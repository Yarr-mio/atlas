import {
  Body,
  Controller,
  Get,
  Inject,
  Param,
  Put,
  UseGuards,
} from '@nestjs/common';
import type { DevDocFilter } from '@polaris/schema';
import { CurrentSession, SessionGuard } from '@/modules/auth/session.guard.ts';
import type { ActiveSession } from '@/modules/auth/session.service.ts';
import { DevDocFilterService } from '@/modules/dev-doc/dev-doc-filter.service.ts';
import {
  DevDocFilterDto,
  DevDocProjectParamDto,
} from '@/modules/dev-doc/dto.ts';

/** D04 트리 필터 기억(내 설정) */
@Controller('workspaces/:ws/projects/:projectKey/dev-doc-filter')
@UseGuards(SessionGuard)
export class DevDocFilterController {
  private readonly filters: DevDocFilterService;

  constructor(@Inject(DevDocFilterService) filters: DevDocFilterService) {
    this.filters = filters;
  }

  @Get()
  get(
    @CurrentSession() session: ActiveSession,
    @Param() params: DevDocProjectParamDto,
  ): Promise<DevDocFilter> {
    return this.filters.get(session.userId, params);
  }

  @Put()
  put(
    @CurrentSession() session: ActiveSession,
    @Param() params: DevDocProjectParamDto,
    @Body() body: DevDocFilterDto,
  ): Promise<DevDocFilter> {
    return this.filters.put(session.userId, params, body);
  }
}
