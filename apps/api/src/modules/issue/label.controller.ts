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
  Post,
  UseGuards,
} from '@nestjs/common';
import type { Label, LabelList } from '@polaris/schema';
import { CurrentSession, SessionGuard } from '@/modules/auth/session.guard.ts';
import type { ActiveSession } from '@/modules/auth/session.service.ts';
import {
  CreateLabelDto,
  IssueProjectParamDto,
  LabelParamDto,
  UpdateLabelDto,
} from '@/modules/issue/dto.ts';
import { LabelService } from '@/modules/issue/label.service.ts';

/** 프로젝트 라벨 CRUD(W13) */
@Controller('workspaces/:ws/projects/:projectKey/labels')
@UseGuards(SessionGuard)
export class LabelController {
  private readonly labels: LabelService;

  constructor(@Inject(LabelService) labels: LabelService) {
    this.labels = labels;
  }

  @Get()
  list(
    @CurrentSession() session: ActiveSession,
    @Param() params: IssueProjectParamDto,
  ): Promise<LabelList> {
    return this.labels.list(session.userId, params);
  }

  @Post()
  create(
    @CurrentSession() session: ActiveSession,
    @Param() params: IssueProjectParamDto,
    @Body() body: CreateLabelDto,
  ): Promise<Label> {
    return this.labels.create(session.userId, params, body);
  }

  @Patch(':labelId')
  update(
    @CurrentSession() session: ActiveSession,
    @Param() params: LabelParamDto,
    @Body() body: UpdateLabelDto,
  ): Promise<Label> {
    return this.labels.update(session.userId, params, body);
  }

  @Delete(':labelId')
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(
    @CurrentSession() session: ActiveSession,
    @Param() params: LabelParamDto,
  ): Promise<void> {
    return this.labels.remove(session.userId, params);
  }
}
