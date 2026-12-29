import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import {
  type DocumentProposalList,
  DocumentProposalOpsPayload,
  type DocumentProposalParam,
  DocumentProposalStatus,
  ErrorCode,
  type PlanningDocumentParam,
  PlanningKind,
  type ProjectParam,
  PROPOSAL_LIST_LIMIT,
  SseOp,
} from '@polaris/schema';
import { AppError, notFoundError } from '@/common/errors/app-error.ts';
import type { TenantClient } from '@/infra/prisma/index.ts';
import { documentProposalChanged } from '@/infra/realtime/index.ts';
import {
  commitAcceptedProposal,
  loadOpenProposal,
  PROPOSAL_SELECT,
  type ProposalRow,
  toProposalItem,
} from '@/modules/planning-proposal/accept-proposal.helper.ts';
import type { SummaryOptions } from '@/modules/planning-proposal/planning-change-summary.ts';
import { loadFreshWorkingStateDoc } from '@/modules/planning-proposal/planning-doc-helpers.ts';
import {
  PlanningLive,
  PlanningScope,
} from '@/modules/planning-proposal/planning-runtime.ts';
import { detectProposalConflicts } from '@/modules/planning-proposal/planning-target-hashes.ts';

const DOCUMENT_NOT_FOUND = '기획 문서를 찾을 수 없습니다.';
const PROPOSAL_NOT_OPEN = '이미 처리된 제안입니다.';
const ACTIVE_STATUSES: readonly DocumentProposalStatus[] = [
  DocumentProposalStatus.enum.open,
  DocumentProposalStatus.enum.conflicted,
];
const RESOLVED_STATUSES: readonly DocumentProposalStatus[] = [
  DocumentProposalStatus.enum.accepted,
  DocumentProposalStatus.enum.rejected,
];

/** 열린/충돌 제안은 개수 제한 없이 모두 가져오고 처리된 제안만 최근 것 기준으로 자른다 (#25) */
async function loadProposalRows(
  tenant: TenantClient,
  documentId: string,
): Promise<ProposalRow[]> {
  const [activeRows, resolvedRows] = await Promise.all([
    tenant.documentProposal.findMany({
      where: { documentId, status: { in: [...ACTIVE_STATUSES] } },
      orderBy: [{ createdAt: 'desc' }],
      select: PROPOSAL_SELECT,
    }) as unknown as Promise<ProposalRow[]>,
    tenant.documentProposal.findMany({
      where: { documentId, status: { in: [...RESOLVED_STATUSES] } },
      orderBy: [{ createdAt: 'desc' }],
      take: PROPOSAL_LIST_LIMIT,
      select: PROPOSAL_SELECT,
    }) as unknown as Promise<ProposalRow[]>,
  ]);
  return [...activeRows, ...resolvedRows];
}

/** 기획 문서 에이전트 제안 조회 · 수락 · 거절 서비스 (W14-05) */
@Injectable()
export class DocumentProposalService {
  private readonly scope: PlanningScope;
  private readonly runtime: PlanningLive;

  constructor(
    @Inject(PlanningScope) scope: PlanningScope,
    @Inject(PlanningLive) runtime: PlanningLive,
  ) {
    this.scope = scope;
    this.runtime = runtime;
  }

  async listByTarget(
    userId: string,
    params: ProjectParam,
    target: { documentId?: string; kind?: PlanningKind },
  ): Promise<DocumentProposalList> {
    const actor = await this.scope.access.actorFor(params.ws, userId);
    const project = await this.scope.projects.find(actor, params.projectKey);
    const tenant = this.scope.db.tenant(actor.workspaceId);
    const doc = await tenant.document.findFirst({
      where: {
        projectId: project.id,
        deletedAt: null,
        ...(target.documentId
          ? { id: target.documentId }
          : { type: target.kind }),
      },
      select: { id: true },
    });
    if (!doc) throw notFoundError(DOCUMENT_NOT_FOUND);
    return this.list(userId, { ...params, documentId: doc.id });
  }

  /** 전체 내용(withDetail)은 길어서 사람이 검토할 제안에만 싣는다. 처리된 제안은 문서가 이미 바뀌어 전후를 알 수 없다 */
  async list(
    userId: string,
    params: PlanningDocumentParam,
    { withDetail = false }: SummaryOptions = {},
  ): Promise<DocumentProposalList> {
    const actor = await this.scope.access.actorFor(params.ws, userId);
    const project = await this.scope.projects.find(actor, params.projectKey);
    const tenant = this.scope.db.tenant(actor.workspaceId);
    const doc = await tenant.document.findFirst({
      where: { id: params.documentId, projectId: project.id, deletedAt: null },
      select: { id: true, type: true },
    });
    if (!doc) throw notFoundError(DOCUMENT_NOT_FOUND);
    const rows = await loadProposalRows(tenant, doc.id);
    const work = await loadFreshWorkingStateDoc(
      tenant,
      { live: this.runtime.live, seed: this.runtime.seed },
      {
        id: doc.id,
        projectId: project.id,
        workspaceId: actor.workspaceId,
        kind: PlanningKind.parse(doc.type),
        dbState: null,
        dbHash: null,
      },
    );
    try {
      const items = rows.map((row) => {
        const isActive = ACTIVE_STATUSES.includes(row.status);
        // 수락하다 충돌로 저장된 제안도 무엇이 어긋났는지 계속 알려 준다
        const conflicts = isActive
          ? detectProposalConflicts(
              work.doc,
              DocumentProposalOpsPayload.parse(row.opsJson),
              row.baseAnchorHashes,
            )
          : [];
        return toProposalItem(row, conflicts, work.doc, {
          withDetail: withDetail && isActive,
        });
      });
      const openCount = items.filter(
        (i) =>
          i.status === DocumentProposalStatus.enum.open ||
          i.status === DocumentProposalStatus.enum.conflicted,
      ).length;
      return { items, openCount };
    } finally {
      work.doc.destroy();
    }
  }

  async accept(
    userId: string,
    params: DocumentProposalParam,
  ): Promise<{
    proposalId: string;
    status: DocumentProposalStatus;
    changeId: string | null;
  }> {
    const actor = await this.scope.access.authorize(
      params.ws,
      userId,
      'document.edit',
    );
    const project = await this.scope.projects.find(actor, params.projectKey);
    const tenant = this.scope.db.tenant(actor.workspaceId);
    return this.runtime.mutex.run(params.documentId, async () => {
      const loaded = await loadOpenProposal(tenant, project.id, params);
      return commitAcceptedProposal(
        { tenant, runtime: this.runtime, actor, projectId: project.id },
        loaded,
      );
    });
  }

  async reject(
    userId: string,
    params: DocumentProposalParam,
  ): Promise<{ proposalId: string; status: DocumentProposalStatus }> {
    const actor = await this.scope.access.authorize(
      params.ws,
      userId,
      'document.edit',
    );
    const project = await this.scope.projects.find(actor, params.projectKey);
    const tenant = this.scope.db.tenant(actor.workspaceId);
    const { count } = await tenant.documentProposal.updateMany({
      where: {
        id: params.proposalId,
        documentId: params.documentId,
        document: { projectId: project.id, deletedAt: null },
        status: { in: [...ACTIVE_STATUSES] },
      },
      data: {
        status: DocumentProposalStatus.enum.rejected,
        resolvedBy: actor.userId,
        resolvedAt: new Date(),
      },
    });
    if (count === 0) {
      throw new AppError(
        ErrorCode.ProposalNotOpen,
        HttpStatus.CONFLICT,
        PROPOSAL_NOT_OPEN,
      );
    }
    this.runtime.bus.publish(
      actor.workspaceId,
      documentProposalChanged(
        project.id,
        params.documentId,
        params.proposalId,
        SseOp.enum.updated,
      ),
    );
    return {
      proposalId: params.proposalId,
      status: DocumentProposalStatus.enum.rejected,
    };
  }
}
