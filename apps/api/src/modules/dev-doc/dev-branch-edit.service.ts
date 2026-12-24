import { Inject, Injectable } from '@nestjs/common';
import {
  type DevBranch,
  type DevBranchAssigneeParam,
  type DevBranchParam,
  SseOp,
  type UpdateDevBranchInput,
} from '@polaris/schema';
import { onUniqueViolation, type TenantClient } from '@/infra/prisma/index.ts';
import { devDocChanged, RealtimeBus } from '@/infra/realtime/index.ts';
import {
  assertLiveRepository,
  branchTaken,
} from '@/modules/dev-doc/dev-branch.service.ts';
import { assertAssignable } from '@/modules/dev-doc/dev-doc-assignees.ts';
import { branchNotFound } from '@/modules/dev-doc/dev-doc-errors.ts';
import {
  type DevDocContext,
  DevDocScope,
} from '@/modules/dev-doc/dev-doc-scope.ts';
import { BRANCH_INCLUDE, toDevBranch } from '@/modules/dev-doc/dev-doc-view.ts';

interface BranchKey {
  id: string;
  slug: string;
}

/** 브랜치 폴더 고치기(D-7 · D08): 보관 · 되살리기 · 레포 바꾸기와 담당(여러 명, 표시용) */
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

  /**
   * 준 칸만 바꾼다. 보관해도 안의 문서는 편집된다(트리에서 기본 숨김일 뿐이다).
   * 레포를 바꾸면 폴더에서 레포를 물려받는 안의 문서도 모두 따라 바뀐다
   */
  async update(
    userId: string,
    params: DevBranchParam,
    input: UpdateDevBranchInput,
  ): Promise<DevBranch> {
    const context = await this.scope.resolve(userId, params, 'document.edit');
    const branch = await this.findBranch(context, params.branchId);
    const row = await onUniqueViolation(
      () =>
        context.tenant.$transaction(async (tx) => {
          if (input.repositoryId !== undefined) {
            await this.assertMovable(
              tx,
              context.project.id,
              branch,
              input.repositoryId,
            );
          }
          return tx.devBranch.update({
            where: { id: branch.id },
            data: { status: input.status, repositoryId: input.repositoryId },
            include: BRANCH_INCLUDE,
          });
        }),
      branchTaken,
    );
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

  /** 살아 있는 레포이고, 그 레포에 같은 이름 폴더(보관 포함)가 없어야 옮길 수 있다 */
  private async assertMovable(
    tx: Pick<TenantClient, 'projectRepository' | 'devBranch'>,
    projectId: string,
    branch: BranchKey,
    repositoryId: string,
  ): Promise<void> {
    await assertLiveRepository(tx, projectId, repositoryId);
    const taken = await tx.devBranch.findFirst({
      where: {
        projectId,
        repositoryId,
        slug: branch.slug,
        id: { not: branch.id },
      },
      select: { id: true },
    });
    if (taken) {
      throw branchTaken();
    }
  }

  private async findBranch(
    { project, tenant }: DevDocContext,
    branchId: string,
  ): Promise<BranchKey> {
    const branch = await tenant.devBranch.findFirst({
      where: { id: branchId, projectId: project.id },
      select: { id: true, slug: true },
    });
    if (!branch) {
      throw branchNotFound();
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
