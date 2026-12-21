import {
  Body,
  Controller,
  Inject,
  Param,
  Post,
  UseGuards,
} from '@nestjs/common';
import type { DevBranch } from '@polaris/schema';
import { CurrentSession, SessionGuard } from '@/modules/auth/session.guard.ts';
import type { ActiveSession } from '@/modules/auth/session.service.ts';
import { DevBranchService } from '@/modules/dev-doc/dev-branch.service.ts';
import {
  CreateDevBranchDto,
  DevDocProjectParamDto,
} from '@/modules/dev-doc/dto.ts';

/** D11 새 브랜치 폴더 */
@Controller('workspaces/:ws/projects/:projectKey/dev-branches')
@UseGuards(SessionGuard)
export class DevBranchController {
  private readonly branches: DevBranchService;

  constructor(@Inject(DevBranchService) branches: DevBranchService) {
    this.branches = branches;
  }

  @Post()
  create(
    @CurrentSession() session: ActiveSession,
    @Param() params: DevDocProjectParamDto,
    @Body() body: CreateDevBranchDto,
  ): Promise<DevBranch> {
    return this.branches.create(session.userId, params, body);
  }
}
