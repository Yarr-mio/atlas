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

/** 팀 설정 > 멤버 (F04): 목록은 팀원 누구나, 역할 변경 · 내보내기는 member.role */
@Controller('workspaces/:ws/members')
@UseGuards(SessionGuard)
export class MembersController {
  private readonly members: MembersService;

  constructor(@Inject(MembersService) members: MembersService) {
    this.members = members;
  }

  @Get()
  async list(
    @CurrentSession() session: ActiveSession,
    @Param() params: WorkspaceSlugParamDto,
  ): Promise<MemberList> {
    return { items: await this.members.list(session.userId, params.ws) };
  }

  @Patch(':userId')
  @HttpCode(HttpStatus.NO_CONTENT)
  async changeRole(
    @CurrentSession() session: ActiveSession,
    @Param() params: MemberParamDto,
    @Body() body: UpdateMemberDto,
  ): Promise<void> {
    await this.members.changeRole(
      session.userId,
      params.ws,
      params.userId,
      body.role,
    );
  }

  @Delete(':userId')
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(
    @CurrentSession() session: ActiveSession,
    @Param() params: MemberParamDto,
  ): Promise<void> {
    await this.members.remove(session.userId, params.ws, params.userId);
  }
}
