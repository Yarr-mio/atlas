import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import {
  type CreateDevDocInput,
  type DevDocHead,
  type DevDocParam,
  devDocBaseFileName,
  devDocDate,
  devDocTitleSlug,
  devDocUniqueFileName,
  ErrorCode,
  isReservedDevDocTitle,
  type ProjectParam,
  SseOp,
} from '@polaris/schema';
import { AppError, notFoundError } from '@/common/errors/app-error.ts';
import { isUniqueViolation, type TenantClient } from '@/infra/prisma/index.ts';
import { devDocChanged, RealtimeBus } from '@/infra/realtime/index.ts';
import {
  type BranchTx,
  DevBranchService,
} from '@/modules/dev-doc/dev-branch.service.ts';
import { DevDocScope } from '@/modules/dev-doc/dev-doc-scope.ts';
import {
  BRANCH_INCLUDE,
  type BranchRow,
  DOCUMENT_SELECT,
  toDevDocHead,
} from '@/modules/dev-doc/dev-doc-view.ts';
import type { WorkspaceActor } from '@/modules/workspace/workspace-access.service.ts';

const DEV_DOC_NOT_FOUND = '개발 문서를 찾을 수 없습니다.';
const BRANCH_NOT_FOUND = '브랜치 폴더를 찾을 수 없습니다.';
const NAME_RESERVED =
  '공통 문서 이름(API 명세 · ERD · 아키텍처 개요 · 환경 · 배포)은 쓸 수 없습니다.';
/** 같은 파일명 · 폴더를 동시에 만들어 유일 제약에 걸리면 다시 계산하는 횟수 */
const CREATE_ATTEMPTS = 3;

type CreateTx = BranchTx & Pick<TenantClient, 'devDoc' | 'document'>;

interface Created {
  docId: string;
  branchId: string;
  branchCreated: boolean;
}

function nameReserved(): AppError {
  return new AppError(
    ErrorCode.DevDocNameReserved,
    HttpStatus.BAD_REQUEST,
    NAME_RESERVED,
  );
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
    const created = await this.createWithRetry(
      tenant,
      actor,
      project.id,
      input,
    );
    if (created.branchCreated) {
      this.events.publish(
        actor.workspaceId,
        devDocChanged(project.id, created.branchId, SseOp.enum.created),
      );
    }
    this.events.publish(
      actor.workspaceId,
      devDocChanged(project.id, created.docId, SseOp.enum.created),
    );
    return this.findHead(tenant, project.id, created.docId);
  }

  async head(userId: string, params: DevDocParam): Promise<DevDocHead> {
    const { project, tenant } = await this.scope.resolve(userId, params);
    return this.findHead(tenant, project.id, params.devDocId);
  }

  private async createWithRetry(
    tenant: TenantClient,
    actor: WorkspaceActor,
    projectId: string,
    input: CreateDevDocInput,
  ): Promise<Created> {
    for (let attempt = 1; ; attempt += 1) {
      try {
        return await tenant.$transaction((tx) =>
          this.insert(tx, actor, projectId, input),
        );
      } catch (error) {
        if (!isUniqueViolation(error) || attempt >= CREATE_ATTEMPTS) {
          throw error;
        }
      }
    }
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
    const base = devDocBaseFileName(date, input.title);
    const taken = await tx.devDoc.findMany({
      where: { projectId, deletedAt: null, fileName: { startsWith: base } },
      select: { fileName: true },
    });
    const fileName = devDocUniqueFileName(
      base,
      new Set(taken.map((row) => row.fileName)),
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

  private async findHead(
    tenant: TenantClient,
    projectId: string,
    devDocId: string,
  ): Promise<DevDocHead> {
    const row = await tenant.devDoc.findFirst({
      where: { id: devDocId, projectId, deletedAt: null },
      include: {
        branch: { include: BRANCH_INCLUDE },
        documents: DOCUMENT_SELECT,
      },
    });
    const head = row ? toDevDocHead(row) : null;
    if (head === null) {
      throw notFoundError(DEV_DOC_NOT_FOUND);
    }
    return head;
  }
}
