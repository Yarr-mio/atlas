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
import type { TrashItem, TrashList } from '@polaris/schema';
import { CurrentSession, SessionGuard } from '@/modules/auth/session.guard.ts';
import type { ActiveSession } from '@/modules/auth/session.service.ts';
import { ProjectParamDto } from '@/modules/project/dto.ts';
import { MoveToTrashDto, TrashItemParamDto } from '@/modules/trash/dto.ts';
import { TrashService } from '@/modules/trash/trash.service.ts';

/** 프로젝트 휴지통 (F10 · H05) */
@Controller('workspaces/:ws/projects/:projectKey/trash')
@UseGuards(SessionGuard)
export class TrashController {
  private readonly trash: TrashService;

  constructor(@Inject(TrashService) trash: TrashService) {
    this.trash = trash;
  }

  @Get()
  list(
    @CurrentSession() session: ActiveSession,
    @Param() params: ProjectParamDto,
  ): Promise<TrashList> {
    return this.trash.list(session.userId, params.ws, params.projectKey);
  }

  @Post()
  move(
    @CurrentSession() session: ActiveSession,
    @Param() params: ProjectParamDto,
    @Body() body: MoveToTrashDto,
  ): Promise<TrashItem> {
    return this.trash.move(session.userId, params.ws, params.projectKey, body);
  }

  @Post(':itemId/restore')
  @HttpCode(HttpStatus.NO_CONTENT)
  restore(
    @CurrentSession() session: ActiveSession,
    @Param() params: TrashItemParamDto,
  ): Promise<void> {
    return this.trash.restore(
      session.userId,
      params.ws,
      params.projectKey,
      params.itemId,
    );
  }

  @Delete(':itemId')
  @HttpCode(HttpStatus.NO_CONTENT)
  purge(
    @CurrentSession() session: ActiveSession,
    @Param() params: TrashItemParamDto,
  ): Promise<void> {
    return this.trash.purge(
      session.userId,
      params.ws,
      params.projectKey,
      params.itemId,
    );
  }
}
