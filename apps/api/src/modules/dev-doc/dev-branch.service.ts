import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import {
  type CreateDevBranchInput,
  type DevBranch,
  devBranchSlug,
  ErrorCode,
  type ProjectParam,
  SseOp,
} from '@polaris/schema';
import { AppError, notFoundError } from '@/common/errors/app-error.ts';
import { onUniqueViolation, type TenantClient } from '@/infra/prisma/index.ts';
import {
  devDocChanged,
  issueChanged,
  RealtimeBus,
} from '@/infra/realtime/index.ts';
import {
  BRANCH_INCLUDE,
  type BranchRow,
  toDevBranch,
} from '@/modules/dev-doc/dev-doc-view.ts';
import { DevDocScope } from '@/modules/dev-doc/dev-doc-scope.ts';
import { linkBranchToIssues } from '@/modules/issue/issue-branch-link.ts';
import { liveRepositories } from '@/modules/project/repository.service.ts';
import type { WorkspaceActor } from '@/modules/workspace/workspace-access.service.ts';

const REPOSITORY_NOT_FOUND = '레포를 찾을 수 없습니다.';
const REPOSITORY_REQUIRED = '레포가 여러 개라 폴더의 레포를 골라야 합니다.';
const BRANCH_TAKEN = '이 레포에 같은 브랜치 폴더가 이미 있습니다.';

export type BranchTx = Pick<
  TenantClient,
  | 'project'
  | 'projectRepository'
  | 'devBranch'
  | 'devBranchAssignee'
  | 'issue'
  | 'issueBranch'
>;

export interface BranchTarget {
  name: string;
  /** undefined · null이면 레포 수로 정한다(2개 이상 필수 · 1개 자동 · 0개 없음) */
  repositoryId?: string | null | undefined;
}

function repositoryRequired(): AppError {
  return new AppError(
    ErrorCode.DevBranchRepositoryRequired,
    HttpStatus.BAD_REQUEST,
    REPOSITORY_REQUIRED,
  );
}

export function branchTaken(): AppError {
  return new AppError(
    ErrorCode.DevBranchTaken,
    HttpStatus.CONFLICT,
    BRANCH_TAKEN,
  );
}

/** 이 프로젝트의 살아 있는(해제하지 않은) 레포가 아니면 404 */
export async function assertLiveRepository(
  tx: Pick<BranchTx, 'projectRepository'>,
  projectId: string,
  repositoryId: string,
): Promise<void> {
  const live = await liveRepositories(tx, projectId);
  if (!live.some(({ id }) => id === repositoryId)) {
    throw notFoundError(REPOSITORY_NOT_FOUND);
  }
}

/**
 * 브랜치 폴더(D-7 · D11): 구분 키는 (레포, 브랜치 slug). 만든 사람이 기본 담당. 이름에 이슈 키가 있으면 그 이슈에 잇는다(I-6).
 * 새 문서가 폴더 이름으로 오면 같은 서비스로 찾거나 만든다
 */
@Injectable()
export class DevBranchService {
  private readonly scope: DevDocScope;
  private readonly events: RealtimeBus;

  constructor(
    @Inject(DevDocScope) scope: DevDocScope,
    @Inject(RealtimeBus) events: RealtimeBus,
  ) {
    this.scope = scope;
    this.events = events;
  }

  async create(
    userId: string,
    params: ProjectParam,
    input: CreateDevBranchInput,
  ): Promise<DevBranch> {
    const { actor, project, tenant } = await this.scope.resolve(
      userId,
      params,
      'document.edit',
    );
    const row = await onUniqueViolation(
      () =>
        tenant.$transaction(async (tx) => {
          const repositoryId = await this.resolveRepository(
            tx,
            project.id,
            input.repositoryId,
          );
          const slug = devBranchSlug(input.name);
          const existing = await tx.devBranch.findFirst({
            where: { projectId: project.id, repositoryId, slug },
            select: { id: true },
          });
          if (existing) {
            throw branchTaken();
          }
          return this.insert(tx, actor, project.id, {
            name: input.name,
            repositoryId,
          });
        }),
      branchTaken,
    );
    await this.publishCreated(tenant, actor.workspaceId, {
      projectId: project.id,
      branchId: row.id,
    });
    return toDevBranch(row);
  }

  /**
   * 커밋 뒤 SSE: 새 폴더(dev_doc)와, 이름의 키로 자동으로 이은 이슈(issue, 그 이슈 연결 탭이 다시 읽게).
   * 문서를 처음 쓰며 폴더를 만든 경우(DevDocService)도 이것을 부른다
   */
  async publishCreated(
    tenant: Pick<TenantClient, 'issueBranch'>,
    workspaceId: string,
    { projectId, branchId }: { projectId: string; branchId: string },
  ): Promise<void> {
    const linked = await tenant.issueBranch.findMany({
      where: { devBranchId: branchId },
      select: { issueId: true },
    });
    this.events.publish(
      workspaceId,
      devDocChanged(projectId, branchId, SseOp.enum.created),
      ...linked.map(({ issueId }) =>
        issueChanged(projectId, issueId, SseOp.enum.updated),
      ),
    );
  }

  /** 문서를 처음 쓸 때(D-7): 같은 (레포, slug) 폴더가 있으면 그것, 없으면 만든다. 만들었는지도 돌려준다 */
  async ensure(
    tx: BranchTx,
    actor: WorkspaceActor,
    projectId: string,
    target: BranchTarget,
  ): Promise<{ row: BranchRow; created: boolean }> {
    const { repositoryId, row } = await this.lookup(tx, projectId, target);
    if (row) {
      return { row, created: false };
    }
    return {
      row: await this.insert(tx, actor, projectId, {
        name: target.name,
        repositoryId,
      }),
      created: true,
    };
  }

  /** 그 이름의 문서가 들어갈 폴더와 레포. 아직 없는 폴더면 row가 null */
  async lookup(
    tx: Pick<BranchTx, 'projectRepository' | 'devBranch'>,
    projectId: string,
    target: BranchTarget,
  ): Promise<{ repositoryId: string | null; row: BranchRow | null }> {
    const repositoryId = await this.resolveRepository(
      tx,
      projectId,
      target.repositoryId,
    );
    const row = await tx.devBranch.findFirst({
      where: { projectId, repositoryId, slug: devBranchSlug(target.name) },
      include: BRANCH_INCLUDE,
    });
    return { repositoryId, row };
  }

  private async insert(
    tx: BranchTx,
    actor: WorkspaceActor,
    projectId: string,
    branch: { name: string; repositoryId: string | null },
  ): Promise<BranchRow> {
    const created = await tx.devBranch.create({
      data: {
        workspaceId: actor.workspaceId,
        projectId,
        repositoryId: branch.repositoryId,
        name: branch.name,
        slug: devBranchSlug(branch.name),
        createdBy: actor.userId,
      },
    });
    await tx.devBranchAssignee.create({
      data: {
        workspaceId: actor.workspaceId,
        branchId: created.id,
        userId: actor.userId,
      },
    });
    const project = await tx.project.findFirstOrThrow({
      where: { id: projectId },
      select: { key: true },
    });
    await linkBranchToIssues(tx, {
      workspaceId: actor.workspaceId,
      projectId,
      projectKey: project.key,
      branchId: created.id,
      name: branch.name,
    });
    return tx.devBranch.findFirstOrThrow({
      where: { id: created.id },
      include: BRANCH_INCLUDE,
    });
  }

  /** 고른 레포가 이 프로젝트의 살아 있는 레포인지 보고, 안 골랐으면 레포 수로 정한다(D-7) */
  private async resolveRepository(
    tx: Pick<BranchTx, 'projectRepository'>,
    projectId: string,
    repositoryId: string | null | undefined,
  ): Promise<string | null> {
    if (repositoryId !== undefined && repositoryId !== null) {
      await assertLiveRepository(tx, projectId, repositoryId);
      return repositoryId;
    }
    const [only, ...rest] = await liveRepositories(tx, projectId);
    if (only === undefined) {
      return null;
    }
    if (rest.length > 0) {
      throw repositoryRequired();
    }
    return only.id;
  }
}
