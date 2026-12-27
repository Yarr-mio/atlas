import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import {
  type AgentScope,
  DOCUMENT_PROPOSAL_OPEN_LIMIT,
  type DocumentContent,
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
import type { StoreMeta } from '@/modules/document/document-store-steps.ts';
import {
  assertPlanningBaseRev,
  assertProposalOpenQuota,
  loadFreshWorkingStateDoc,
  type ResolvedPlanningDoc,
  resolvePlanningDoc,
} from '@/modules/planning-proposal/planning-doc-helpers.ts';
import {
  type AnyPlanningOp,
  applyPlanningPayload,
  buildOpsPayload,
  partitionPlanningOps,
} from '@/modules/planning-proposal/planning-ops-dispatcher.ts';
import {
  PlanningLive,
  PlanningScope,
} from '@/modules/planning-proposal/planning-runtime.ts';
import {
  type StagedProposal,
  stagePlanningClone,
} from '@/modules/planning-proposal/planning-stage-clone.ts';
import {
  effectivePlanningWritePolicy,
  readProjectSettings,
} from '@/modules/project/project-settings.ts';

const VALIDATION_ERROR = '문서 검증에 실패했습니다.';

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
  baseRev: string;
  intent: string;
  staged: StagedProposal;
}

/** 기획 문서 5종 에이전트 쓰기(4단 정책 판정 · 혼합 요청 사전 검증 · 사본 검증 · 역연산/제안 저장, W14-05) */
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

  private splitPayloads(
    kind: PlanningKind,
    directOps: AnyPlanningOp[],
    proposedOps: AnyPlanningOp[],
  ) {
    return {
      directPayload:
        directOps.length > 0 ? buildOpsPayload(kind, directOps) : null,
      proposedPayload:
        proposedOps.length > 0 ? buildOpsPayload(kind, proposedOps) : null,
    };
  }

  private async commitAndPersist(
    tenant: TenantClient,
    docInfo: ResolvedPlanningDoc,
    req: {
      intent: string;
      policy: string;
      directPayload: DocumentProposalOpsPayload | null;
      staged: StagedProposal | null;
      previousContent: DocumentContent | null;
    },
    actor: { userId: string; grant: AgentGrantContext },
  ): Promise<PlanningAgentEditResult> {
    const applied = req.directPayload
      ? await this.commitDirectOps(docInfo, req.directPayload, {
          userId: actor.userId,
          grantId: actor.grant.grantId,
          previousContent: req.previousContent,
        })
      : null;
    const proposal = req.staged
      ? await this.persistProposalRow(
          tenant,
          docInfo,
          {
            baseRev: applied?.rev ?? req.staged.baseRev,
            intent: req.intent,
            staged: req.staged,
          },
          actor,
        )
      : null;
    return {
      documentId: docInfo.id,
      kind: docInfo.kind,
      policy: req.policy,
      applied,
      proposal,
    };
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
    const work = await loadFreshWorkingStateDoc(
      tenant,
      { live: this.runtime.live, seed: this.runtime.seed },
      docInfo,
    );
    try {
      assertPlanningBaseRev(req.input.baseRev, work.rev);
      const { directPayload, proposedPayload } = this.splitPayloads(
        req.input.kind,
        req.directOps,
        req.proposedOps,
      );
      if (proposedPayload) {
        await assertProposalOpenQuota(
          tenant,
          docInfo.id,
          DOCUMENT_PROPOSAL_OPEN_LIMIT,
        );
      }
      const staged = stagePlanningClone({
        workDoc: work.doc,
        baseRev: work.rev,
        directPayload,
        proposedPayload,
      });
      return await this.commitAndPersist(
        tenant,
        docInfo,
        {
          intent: req.input.intent,
          policy: req.policy,
          directPayload,
          staged,
          previousContent: work.content,
        },
        actor,
      );
    } finally {
      work.doc.destroy();
    }
  }

  private async commitDirectOps(
    docInfo: ResolvedPlanningDoc,
    payload: DocumentProposalOpsPayload,
    actor: {
      userId: string;
      grantId: string;
      previousContent: DocumentContent | null;
    },
  ) {
    let changeId: string | null = null;
    let rev = '';
    let createdIds: string[] = [];
    const meta: StoreMeta = {
      actor: { userId: actor.userId, viaGrantId: actor.grantId },
      previousContent: actor.previousContent,
      onChangeCreated: (id) => {
        changeId = id;
      },
      onStored: ({ contentHash }) => {
        rev = contentHash;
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
    return { opsCount: payload.ops.length, changeId, rev, createdIds };
  }

  private async persistProposalRow(
    tenant: TenantClient,
    docInfo: ResolvedPlanningDoc,
    req: ProposalCreateReq,
    actor: { userId: string; grant: AgentGrantContext },
  ) {
    const { staged } = req;
    const row = await tenant.documentProposal.create({
      data: {
        workspaceId: docInfo.workspaceId,
        documentId: docInfo.id,
        grantId: actor.grant.grantId,
        userId: actor.userId,
        clientName: actor.grant.clientName,
        baseRev: req.baseRev,
        baseAnchorHashes: staged.baseAnchorHashes as Prisma.InputJsonValue,
        intent: req.intent,
        opsJson: staged.payload as Prisma.InputJsonValue,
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
      opsCount: staged.payload.ops.length,
      changes: staged.changes,
    };
  }
}
