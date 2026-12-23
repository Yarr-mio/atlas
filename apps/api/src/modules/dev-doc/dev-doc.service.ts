import { Inject, Injectable } from '@nestjs/common';
import {
  type CreateDevDocInput,
  type DevDocHead,
  type DevDocParam,
  devDocBaseFileName,
  devDocDate,
  devDocTitleSlug,
  isReservedDevDocTitle,
  type ProjectParam,
  SseOp,
} from '@polaris/schema';
import { notFoundError } from '@/common/errors/app-error.ts';
import type { TenantClient } from '@/infra/prisma/index.ts';
import { devDocChanged, RealtimeBus } from '@/infra/realtime/index.ts';
import {
  type BranchTx,
  DevBranchService,
} from '@/modules/dev-doc/dev-branch.service.ts';
import { createDevDocAnchors } from '@/modules/dev-doc/dev-doc-anchor.ts';
import { nameReserved } from '@/modules/dev-doc/dev-doc-errors.ts';
import {
  retryOnFileNameRace,
  uniqueDevDocFileName,
} from '@/modules/dev-doc/dev-doc-file-name.ts';
import { findDevDocHead } from '@/modules/dev-doc/dev-doc-head.ts';
import { DevDocScope } from '@/modules/dev-doc/dev-doc-scope.ts';
import {
  BRANCH_INCLUDE,
  type BranchRow,
} from '@/modules/dev-doc/dev-doc-view.ts';
import type { WorkspaceActor } from '@/modules/workspace/workspace-access.service.ts';

const BRANCH_NOT_FOUND = '브랜치 폴더를 찾을 수 없습니다.';

type CreateTx = BranchTx & Pick<TenantClient, 'devDoc' | 'document' | 'anchor'>;

interface Created {
  docId: string;
  branchId: string;
  branchCreated: boolean;
}

/**
 * 개발 문서(D-2 · D03 · D04): 새 문서 · 사이드바 트리 · 문서 머리.
 * 경로 `<branch-slug>/<카테고리>/YYYY-MM-DD-<slug>`는 서버가 정하고 파일명은 프로젝트 안에서 유일하다
 */
@Injectable()
export class DevDocService {
  private readonly scope: DevDocScope;
  private readonly branches: DevBranchService;
  private readonly events: RealtimeBus;

  constructor(
    @Inject(DevDocScope) scope: DevDocScope,
    @Inject(DevBranchService) branches: DevBranchService,
    @Inject(RealtimeBus) events: RealtimeBus,
  ) {
    this.scope = scope;
    this.branches = branches;
    this.events = events;
  }

  /** 사람용 버전 document를 함께 만든다(본문 편집기는 W11-02) */
  async create(
    userId: string,
    params: ProjectParam,
    input: CreateDevDocInput,
  ): Promise<DevDocHead> {
    const { actor, project, tenant } = await this.scope.resolve(
      userId,
      params,
      'document.edit',
    );
    if (isReservedDevDocTitle(input.title)) {
      throw nameReserved();
    }
    const created = await retryOnFileNameRace(() =>
      tenant.$transaction((tx) => this.insert(tx, actor, project.id, input)),
    );
    if (created.branchCreated) {
      await this.branches.publishCreated(tenant, actor.workspaceId, {
        projectId: project.id,
        branchId: created.branchId,
      });
    }
    this.events.publish(
      actor.workspaceId,
      devDocChanged(project.id, created.docId, SseOp.enum.created),
    );
    return findDevDocHead(tenant, project.id, created.docId);
  }

  async head(userId: string, params: DevDocParam): Promise<DevDocHead> {
    const { project, tenant } = await this.scope.resolve(userId, params);
    return findDevDocHead(tenant, project.id, params.devDocId);
  }

  private async insert(
    tx: CreateTx,
    actor: WorkspaceActor,
    projectId: string,
    input: CreateDevDocInput,
  ): Promise<Created> {
    const { row: branch, created: branchCreated } = await this.branchFor(
      tx,
      actor,
      projectId,
      input,
    );
    const now = new Date();
    const date = devDocDate(now);
    const fileName = await uniqueDevDocFileName(
      tx,
      projectId,
      devDocBaseFileName(date, input.title),
    );
    const doc = await tx.devDoc.create({
      data: {
        workspaceId: actor.workspaceId,
        projectId,
        branchId: branch.id,
        kind: 'markdown',
        category: input.category,
        date: new Date(`${date}T00:00:00.000Z`),
        slug: devDocTitleSlug(input.title),
        fileName,
        title: input.title,
        createdBy: actor.userId,
      },
    });
    await tx.document.create({
      data: {
        workspaceId: actor.workspaceId,
        projectId,
        type: 'dev_doc',
        title: input.title,
        devDocId: doc.id,
        variant: 'human',
        createdBy: actor.userId,
      },
    });
    await createDevDocAnchors(tx, actor.workspaceId, [doc]);
    return { docId: doc.id, branchId: branch.id, branchCreated };
  }

  private async branchFor(
    tx: CreateTx,
    actor: WorkspaceActor,
    projectId: string,
    input: CreateDevDocInput,
  ): Promise<{ row: BranchRow; created: boolean }> {
    if (input.branchName !== undefined) {
      return this.branches.ensure(tx, actor, projectId, {
        name: input.branchName,
        repositoryId: input.repositoryId,
      });
    }
    const row = await tx.devBranch.findFirst({
      where: { id: input.branchId, projectId },
      include: BRANCH_INCLUDE,
    });
    if (!row) {
      throw notFoundError(BRANCH_NOT_FOUND);
    }
    return { row, created: false };
  }
}
