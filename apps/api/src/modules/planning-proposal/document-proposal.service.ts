import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import {
  type DocumentProposalList,
  type DocumentProposalParam,
  DocumentProposalStatus,
  ErrorCode,
  type PlanningDocumentParam,
  type PlanningKind,
  type ProjectParam,
  PROPOSAL_LIST_LIMIT,
  SseOp,
} from '@polaris/schema';
import { AppError, notFoundError } from '@/common/errors/app-error.ts';
import { documentProposalChanged } from '@/infra/realtime/index.ts';
import {
  commitAcceptedProposal,
  loadOpenProposal,
  PROPOSAL_SELECT,
  type ProposalRow,
  toProposalItem,
} from '@/modules/planning-proposal/accept-proposal.helper.ts';
import { detectAnchorConflicts } from '@/modules/planning-proposal/planning-doc-helpers.ts';
import {
  PlanningLive,
  PlanningScope,
} from '@/modules/planning-proposal/planning-runtime.ts';

const DOCUMENT_NOT_FOUND = '기획 문서를 찾을 수 없습니다.';
const PROPOSAL_NOT_OPEN = '이미 처리된 제안입니다.';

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

  async list(
    userId: string,
    params: PlanningDocumentParam,
  ): Promise<DocumentProposalList> {
    const actor = await this.scope.access.actorFor(params.ws, userId);
    const project = await this.scope.projects.find(actor, params.projectKey);
    const tenant = this.scope.db.tenant(actor.workspaceId);
    const doc = await tenant.document.findFirst({
      where: { id: params.documentId, projectId: project.id, deletedAt: null },
      select: { id: true },
    });
    if (!doc) throw notFoundError(DOCUMENT_NOT_FOUND);
    const rows = (await tenant.documentProposal.findMany({
      where: { documentId: doc.id },
      orderBy: [{ createdAt: 'desc' }],
      take: PROPOSAL_LIST_LIMIT,
      select: PROPOSAL_SELECT,
    })) as unknown as ProposalRow[];
    const items = await Promise.all(
      rows.map(async (row) => {
        const conflicts =
          row.status === DocumentProposalStatus.enum.open
            ? await detectAnchorConflicts(
                tenant,
                row.documentId,
                row.baseAnchorHashes,
              )
            : [];
        return toProposalItem(row, conflicts);
      }),
    );
    const openCount = items.filter(
      (i) =>
        i.status === DocumentProposalStatus.enum.open ||
        i.status === DocumentProposalStatus.enum.conflicted,
    ).length;
    return { items, openCount };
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
      return commitAcceptedProposal(this.runtime, actor, project.id, loaded);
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
        status: {
          in: [
            DocumentProposalStatus.enum.open,
            DocumentProposalStatus.enum.conflicted,
          ],
        },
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
