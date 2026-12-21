import { Inject, Injectable } from '@nestjs/common';
import {
  type DevBranch,
  type DevBranchAssigneeParam,
  type DevBranchParam,
  SseOp,
  type UpdateDevBranchInput,
} from '@polaris/schema';
import { notFoundError } from '@/common/errors/app-error.ts';
import { devDocChanged, RealtimeBus } from '@/infra/realtime/index.ts';
import { assertAssignable } from '@/modules/dev-doc/dev-doc-assignees.ts';
import {
  type DevDocContext,
  DevDocScope,
} from '@/modules/dev-doc/dev-doc-scope.ts';
import { BRANCH_INCLUDE, toDevBranch } from '@/modules/dev-doc/dev-doc-view.ts';

const BRANCH_NOT_FOUND = '브랜치 폴더를 찾을 수 없습니다.';

/** 브랜치 폴더 고치기(D-7 · D08): 보관 · 되살리기와 담당(여러 명, 표시용) */
@Injectable()
export class DevBranchEditService {
  private readonly scope: DevDocScope;
  private readonly events: RealtimeBus;

  constructor(
    @Inject(DevDocScope) scope: DevDocScope,
    @Inject(RealtimeBus) events: RealtimeBus,
  ) {
    this.scope = scope;
    this.events = events;
  }

  /** 보관해도 안의 문서는 편집된다. 트리에서 기본 숨김일 뿐이다 */
  async update(
    userId: string,
    params: DevBranchParam,
    input: UpdateDevBranchInput,
  ): Promise<DevBranch> {
    const context = await this.scope.resolve(userId, params, 'document.edit');
    const branch = await this.findBranch(context, params.branchId);
    const row = await context.tenant.devBranch.update({
      where: { id: branch.id },
      data: { status: input.status },
      include: BRANCH_INCLUDE,
    });
    this.publish(context, row.id);
    return toDevBranch(row);
  }

  async addAssignee(
    userId: string,
    params: DevBranchAssigneeParam,
  ): Promise<void> {
    const context = await this.scope.resolve(userId, params, 'document.edit');
    const branch = await this.findBranch(context, params.branchId);
    await assertAssignable(context.tenant, params.userId);
    const { count } = await context.tenant.devBranchAssignee.createMany({
      data: {
        workspaceId: context.actor.workspaceId,
        branchId: branch.id,
        userId: params.userId,
      },
      skipDuplicates: true,
    });
    if (count > 0) {
      this.publish(context, branch.id);
    }
  }

  async removeAssignee(
    userId: string,
    params: DevBranchAssigneeParam,
  ): Promise<void> {
    const context = await this.scope.resolve(userId, params, 'document.edit');
    const branch = await this.findBranch(context, params.branchId);
    const { count } = await context.tenant.devBranchAssignee.deleteMany({
      where: { branchId: branch.id, userId: params.userId },
    });
    if (count > 0) {
      this.publish(context, branch.id);
    }
  }

  private async findBranch(
    { project, tenant }: DevDocContext,
    branchId: string,
  ): Promise<{ id: string }> {
    const branch = await tenant.devBranch.findFirst({
      where: { id: branchId, projectId: project.id },
      select: { id: true },
    });
    if (!branch) {
      throw notFoundError(BRANCH_NOT_FOUND);
    }
    return branch;
  }

  private publish({ actor, project }: DevDocContext, branchId: string): void {
    this.events.publish(
      actor.workspaceId,
      devDocChanged(project.id, branchId, SseOp.enum.updated),
    );
  }
}
