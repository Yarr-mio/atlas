import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  Patch,
  Put,
  UseGuards,
} from '@nestjs/common';
import type { DevDocProperties } from '@polaris/schema';
import { CurrentSession, SessionGuard } from '@/modules/auth/session.guard.ts';
import type { ActiveSession } from '@/modules/auth/session.service.ts';
import { DevDocPropertiesService } from '@/modules/dev-doc/dev-doc-properties.service.ts';
import {
  DevDocAssigneeParamDto,
  DevDocParamDto,
  UpdateDevDocPropertiesDto,
} from '@/modules/dev-doc/dto.ts';

/** D01 오른쪽 속성 패널: 자유 속성 · 공통 문서 담당 */
@Controller('workspaces/:ws/projects/:projectKey/dev-docs/:devDocId')
@UseGuards(SessionGuard)
export class DevDocPropertiesController {
  private readonly properties: DevDocPropertiesService;

  constructor(
    @Inject(DevDocPropertiesService) properties: DevDocPropertiesService,
  ) {
    this.properties = properties;
  }

  @Get('properties')
  get(
    @CurrentSession() session: ActiveSession,
    @Param() params: DevDocParamDto,
  ): Promise<DevDocProperties> {
    return this.properties.get(session.userId, params);
  }

  @Patch('properties')
  update(
    @CurrentSession() session: ActiveSession,
    @Param() params: DevDocParamDto,
    @Body() body: UpdateDevDocPropertiesDto,
  ): Promise<DevDocProperties> {
    return this.properties.update(session.userId, params, body);
  }

  @Put('assignees/:userId')
  @HttpCode(HttpStatus.NO_CONTENT)
  addAssignee(
    @CurrentSession() session: ActiveSession,
    @Param() params: DevDocAssigneeParamDto,
  ): Promise<void> {
    return this.properties.addAssignee(session.userId, params);
  }

  @Delete('assignees/:userId')
  @HttpCode(HttpStatus.NO_CONTENT)
  removeAssignee(
    @CurrentSession() session: ActiveSession,
    @Param() params: DevDocAssigneeParamDto,
  ): Promise<void> {
    return this.properties.removeAssignee(session.userId, params);
  }
}
