import { Controller, Get, Inject, Param, UseGuards } from '@nestjs/common';
import type { QaTaskList } from '@polaris/schema';
import { CurrentSession, SessionGuard } from '@/modules/auth/session.guard.ts';
import type { ActiveSession } from '@/modules/auth/session.service.ts';
import { QaTaskProjectParamDto } from '@/modules/qa-case/dto.ts';
import { QaTaskService } from '@/modules/qa-case/qa-task.service.ts';

/** 프로젝트 안 내 할 일 목록, 항상 로그인한 사람 기준 */
@Controller('workspaces/:ws/projects/:projectKey/qa-tasks')
@UseGuards(SessionGuard)
export class QaTaskController {
  private readonly tasks: QaTaskService;

  constructor(@Inject(QaTaskService) tasks: QaTaskService) {
    this.tasks = tasks;
  }

  @Get()
  async list(
    @CurrentSession() session: ActiveSession,
    @Param() params: QaTaskProjectParamDto,
  ): Promise<QaTaskList> {
    return { items: await this.tasks.listMine(session.userId, params) };
  }
}
