import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  Put,
  UseGuards,
} from '@nestjs/common';
import { CurrentSession, SessionGuard } from '@/modules/auth/session.guard.ts';
import type { ActiveSession } from '@/modules/auth/session.service.ts';
import {
  ChangePlanningOwnerDto,
  PlanningDocumentParamDto,
} from '@/modules/project/dto.ts';
import { PlanningOwnerService } from '@/modules/project/planning-owner.service.ts';

/** 기획 문서 머리의 담당(CD-2) */
@Controller(
  'workspaces/:ws/projects/:projectKey/planning-documents/:documentId/owner',
)
@UseGuards(SessionGuard)
export class PlanningOwnerController {
  private readonly owners: PlanningOwnerService;

  constructor(@Inject(PlanningOwnerService) owners: PlanningOwnerService) {
    this.owners = owners;
  }

  @Put()
  @HttpCode(HttpStatus.NO_CONTENT)
  change(
    @CurrentSession() session: ActiveSession,
    @Param() params: PlanningDocumentParamDto,
    @Body() body: ChangePlanningOwnerDto,
  ): Promise<void> {
    return this.owners.change(session.userId, params, body);
  }
}
