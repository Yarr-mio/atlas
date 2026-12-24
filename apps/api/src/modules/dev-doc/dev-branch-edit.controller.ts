import {
  Body,
  Controller,
  Delete,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  Patch,
  Put,
  UseGuards,
} from '@nestjs/common';
import type { DevBranch } from '@polaris/schema';
import { CurrentSession, SessionGuard } from '@/modules/auth/session.guard.ts';
import type { ActiveSession } from '@/modules/auth/session.service.ts';
import { DevBranchEditService } from '@/modules/dev-doc/dev-branch-edit.service.ts';
import {
  DevBranchAssigneeParamDto,
  DevBranchParamDto,
  UpdateDevBranchDto,
} from '@/modules/dev-doc/dto.ts';

/** 브랜치 폴더: 보관 · 되살리기 · 담당(D08) · 레포 바꾸기(D01 속성 패널) */
@Controller('workspaces/:ws/projects/:projectKey/dev-branches/:branchId')
@UseGuards(SessionGuard)
export class DevBranchEditController {
  private readonly branches: DevBranchEditService;

  constructor(@Inject(DevBranchEditService) branches: DevBranchEditService) {
    this.branches = branches;
  }

  @Patch()
  update(
    @CurrentSession() session: ActiveSession,
    @Param() params: DevBranchParamDto,
    @Body() body: UpdateDevBranchDto,
  ): Promise<DevBranch> {
    return this.branches.update(session.userId, params, body);
  }

  @Put('assignees/:userId')
  @HttpCode(HttpStatus.NO_CONTENT)
  addAssignee(
    @CurrentSession() session: ActiveSession,
    @Param() params: DevBranchAssigneeParamDto,
  ): Promise<void> {
    return this.branches.addAssignee(session.userId, params);
  }

  @Delete('assignees/:userId')
  @HttpCode(HttpStatus.NO_CONTENT)
  removeAssignee(
    @CurrentSession() session: ActiveSession,
    @Param() params: DevBranchAssigneeParamDto,
  ): Promise<void> {
    return this.branches.removeAssignee(session.userId, params);
  }
}
