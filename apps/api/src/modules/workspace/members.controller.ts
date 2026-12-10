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
  UseGuards,
} from '@nestjs/common';
import type { MemberList } from '@polaris/schema';
import { CurrentSession, SessionGuard } from '@/modules/auth/session.guard.ts';
import type { ActiveSession } from '@/modules/auth/session.service.ts';
import {
  MemberParamDto,
  UpdateMemberDto,
  WorkspaceSlugParamDto,
} from '@/modules/workspace/dto.ts';
import { MembersService } from '@/modules/workspace/members.service.ts';
import { WorkspaceAccess } from '@/modules/workspace/workspace-access.service.ts';

/** 팀 설정 > 멤버 (F04): 목록은 팀원 누구나, 역할 변경 · 내보내기는 member.role */
@Controller('workspaces/:ws/members')
@UseGuards(SessionGuard)
export class MembersController {
  private readonly members: MembersService;
  private readonly access: WorkspaceAccess;

  constructor(
    @Inject(MembersService) members: MembersService,
    @Inject(WorkspaceAccess) access: WorkspaceAccess,
  ) {
    this.members = members;
    this.access = access;
  }

  @Get()
  async list(
    @CurrentSession() session: ActiveSession,
    @Param() params: WorkspaceSlugParamDto,
  ): Promise<MemberList> {
    const actor = await this.access.actorFor(params.ws, session.userId);
    return { items: await this.members.list(actor) };
  }

  @Patch(':userId')
  @HttpCode(HttpStatus.NO_CONTENT)
  async changeRole(
    @CurrentSession() session: ActiveSession,
    @Param() params: MemberParamDto,
    @Body() body: UpdateMemberDto,
  ): Promise<void> {
    const actor = await this.access.authorize(
      params.ws,
      session.userId,
      'member.role',
    );
    await this.members.changeRole(actor, params.userId, body.role);
  }

  @Delete(':userId')
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(
    @CurrentSession() session: ActiveSession,
    @Param() params: MemberParamDto,
  ): Promise<void> {
    const actor = await this.access.authorize(
      params.ws,
      session.userId,
      'member.role',
    );
    await this.members.remove(actor, params.userId);
  }
}
