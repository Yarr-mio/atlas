import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import { checkDocument } from '@polaris/doc-model';
import {
  type AgentScope,
  DOCUMENT_PROPOSAL_OPEN_LIMIT,
  type DocumentProposalOpsPayload,
  DocumentProposalStatus,
  ErrorCode,
  type PlanningAgentEditResult,
  type PlanningKind,
  type ProjectParam,
  SseOp,
} from '@polaris/schema';
import { AppError } from '@/common/errors/app-error.ts';
import type { Prisma, TenantClient } from '@/infra/prisma/index.ts';
import { documentProposalChanged } from '@/infra/realtime/index.ts';
import { documentHash } from '@/modules/document/document-hash.ts';
import type { StoreMeta } from '@/modules/document/document-store-steps.ts';
import {
  assertPlanningBaseRev,
  loadWorkingStateDoc,
  type ResolvedPlanningDoc,
  resolvePlanningDoc,
  snapshotAnchorHashes,
  validatePlanningClone,
} from '@/modules/planning-proposal/planning-doc-helpers.ts';
import {
  type AnyPlanningOp,
  applyPlanningPayload,
  buildOpsPayload,
  partitionPlanningOps,
  planningTargetAnchorIds,
  summarizePlanningPayload,
} from '@/modules/planning-proposal/planning-ops-dispatcher.ts';
import {
  PlanningLive,
  PlanningScope,
} from '@/modules/planning-proposal/planning-runtime.ts';
import {
  effectivePlanningWritePolicy,
  readProjectSettings,
} from '@/modules/project/project-settings.ts';

const VALIDATION_ERROR = '문서 검증에 실패했습니다.';
const LIMIT_EXCEEDED = `문서당 열린 제안은 최대 ${DOCUMENT_PROPOSAL_OPEN_LIMIT}개까지 가능합니다.`;

export interface PlanningEditInput {
  kind: PlanningKind;
  documentId?: string;
  baseRev?: string;
  intent: string;
  ops: readonly AnyPlanningOp[];
}

export interface AgentGrantContext {
  grantId: string;
  clientName: string | null;
  scopes: ReadonlySet<AgentScope>;
}

interface ProposalCreateReq {
  baseState: Uint8Array;
  baseRev: string;
  intent: string;
  payload: DocumentProposalOpsPayload;
}

/** 기획 문서 5종 에이전트 쓰기(4단 정책 판정 · 혼합 요청 분리 · 사본 검증 · 역연산/제안 저장, W14-05) */
@Injectable()
export class PlanningAgentWriteService {
  private readonly scope: PlanningScope;
  private readonly runtime: PlanningLive;

  constructor(
    @Inject(PlanningScope) scope: PlanningScope,
    @Inject(PlanningLive) runtime: PlanningLive,
  ) {
    this.scope = scope;
    this.runtime = runtime;
  }

  async applyEdit(
    userId: string,
    params: ProjectParam,
    input: PlanningEditInput,
    grant: AgentGrantContext,
  ): Promise<PlanningAgentEditResult> {
    const actor = await this.scope.access.authorize(
      params.ws,
      userId,
      'document.edit',
    );
    const project = await this.scope.projects.find(actor, params.projectKey);
    const policy = effectivePlanningWritePolicy(
      readProjectSettings(project.settings).agentPlanningWritePolicy,
      grant.scopes,
    );
    const tenant = this.scope.db.tenant(actor.workspaceId);
    const docInfo = await resolvePlanningDoc(tenant, {
      workspaceId: actor.workspaceId,
      projectId: project.id,
      kind: input.kind,
      documentId: input.documentId,
    });
    const split = partitionPlanningOps(policy, input.ops);
    return this.runtime.mutex.run(docInfo.id, () =>
      this.executeEditUnderMutex(
        tenant,
        docInfo,
        { input, policy, ...split },
        { userId: actor.userId, grant },
      ),
    );
  }

  private async executeEditUnderMutex(
    tenant: TenantClient,
    docInfo: ResolvedPlanningDoc,
    req: {
      input: PlanningEditInput;
      policy: string;
      directOps: AnyPlanningOp[];
      proposedOps: AnyPlanningOp[];
    },
    actor: { userId: string; grant: AgentGrantContext },
  ): Promise<PlanningAgentEditResult> {
    const work = await loadWorkingStateDoc(
      { live: this.runtime.live, seed: this.runtime.seed },
      docInfo,
    );
    try {
      assertPlanningBaseRev(req.input.baseRev, work.rev);
      const applied =
        req.directOps.length > 0
          ? await this.commitDirectOps(
              docInfo,
              work.state,
              buildOpsPayload(req.input.kind, req.directOps),
              { userId: actor.userId, grantId: actor.grant.grantId },
            )
          : null;
      const proposal =
        req.proposedOps.length > 0
          ? await this.createProposalRow(
              tenant,
              docInfo,
              {
                baseState: applied ? applied.nextState : work.state,
                baseRev: applied?.rev ?? work.rev ?? '',
                intent: req.input.intent,
                payload: buildOpsPayload(req.input.kind, req.proposedOps),
              },
              actor,
            )
          : null;
      return {
        documentId: docInfo.id,
        kind: docInfo.kind,
        policy: req.policy,
        applied: applied ? applied.summary : null,
        proposal,
      };
    } finally {
      work.doc.destroy();
    }
  }

  private async commitDirectOps(
    docInfo: ResolvedPlanningDoc,
    baseState: Uint8Array,
    payload: DocumentProposalOpsPayload,
    actor: { userId: string; grantId: string },
  ) {
    const checked = validatePlanningClone(baseState, payload);
    let changeId: string | null = null;
    let rev = checked.nextRev;
    let createdIds: string[] = [];
    const meta: StoreMeta = {
      actor: { userId: actor.userId, viaGrantId: actor.grantId },
      onChangeCreated: (id) => {
        changeId = id;
      },
    };
    const stored = await this.runtime.live.replace({
      target: {
        workspaceId: docInfo.workspaceId,
        projectId: docInfo.projectId,
        documentId: docInfo.id,
        documentType: docInfo.kind,
      },
      userId: actor.userId,
      keepUndo: true,
      write: (doc) => {
        const applied = applyPlanningPayload(doc, payload);
        createdIds = applied.createdIds;
        if (applied.inverseOps.length > 0) {
          meta.inverseOps = { version: 1, ops: applied.inverseOps };
        }
        const check = checkDocument(doc, docInfo.kind);
        if (check.ok) rev = documentHash(check.content);
      },
      meta,
    });
    if (!stored.ok) {
      throw new AppError(
        ErrorCode.DocumentValidationFailed,
        HttpStatus.BAD_REQUEST,
        VALIDATION_ERROR,
      );
    }
    return {
      nextState: checked.nextState,
      rev,
      summary: { opsCount: payload.ops.length, changeId, rev, createdIds },
    };
  }

  private async createProposalRow(
    tenant: TenantClient,
    docInfo: ResolvedPlanningDoc,
    req: ProposalCreateReq,
    actor: { userId: string; grant: AgentGrantContext },
  ) {
    const openCount = await tenant.documentProposal.count({
      where: {
        documentId: docInfo.id,
        status: DocumentProposalStatus.enum.open,
      },
    });
    if (openCount >= DOCUMENT_PROPOSAL_OPEN_LIMIT) {
      throw new AppError(
        ErrorCode.ProposalLimitExceeded,
        HttpStatus.CONFLICT,
        LIMIT_EXCEEDED,
      );
    }
    validatePlanningClone(req.baseState, req.payload);
    const baseAnchorHashes = await this.collectAnchorHashes(
      tenant,
      docInfo,
      req,
    );
    return this.persistProposalRow(tenant, docInfo, req, {
      actor,
      baseAnchorHashes,
    });
  }

  private async collectAnchorHashes(
    tenant: TenantClient,
    docInfo: ResolvedPlanningDoc,
    req: ProposalCreateReq,
  ) {
    const temp = await loadWorkingStateDoc(
      { live: this.runtime.live, seed: this.runtime.seed },
      { ...docInfo, dbState: req.baseState },
    );
    const targetIds = planningTargetAnchorIds(temp.doc, req.payload);
    temp.doc.destroy();
    return snapshotAnchorHashes(tenant, docInfo.id, targetIds);
  }

  private async persistProposalRow(
    tenant: TenantClient,
    docInfo: ResolvedPlanningDoc,
    req: ProposalCreateReq,
    extra: {
      actor: { userId: string; grant: AgentGrantContext };
      baseAnchorHashes: Record<string, string>;
    },
  ) {
    const row = await tenant.documentProposal.create({
      data: {
        workspaceId: docInfo.workspaceId,
        documentId: docInfo.id,
        grantId: extra.actor.grant.grantId,
        userId: extra.actor.userId,
        clientName: extra.actor.grant.clientName,
        baseRev: req.baseRev,
        baseAnchorHashes: extra.baseAnchorHashes as Prisma.InputJsonValue,
        intent: req.intent,
        opsJson: req.payload as Prisma.InputJsonValue,
        status: DocumentProposalStatus.enum.open,
      },
      select: { id: true, status: true },
    });
    this.runtime.bus.publish(
      docInfo.workspaceId,
      documentProposalChanged(
        docInfo.projectId,
        docInfo.id,
        row.id,
        SseOp.enum.created,
      ),
    );
    return {
      id: row.id,
      status: DocumentProposalStatus.parse(row.status),
      opsCount: req.payload.ops.length,
      changes: summarizePlanningPayload(req.payload),
    };
  }
}
