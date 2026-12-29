import { Inject, Injectable } from '@nestjs/common';
import {
  type AgentScope,
  DOCUMENT_PROPOSAL_OPEN_LIMIT,
  type DocumentContent,
  type DocumentProposalOpsPayload,
  DocumentProposalStatus,
  type PlanningAgentEditResult,
  type PlanningKind,
  type PlanningWritePolicy,
  type ProjectParam,
  SseOp,
} from '@polaris/schema';
import type * as Y from 'yjs';
import type { Prisma, TenantClient } from '@/infra/prisma/index.ts';
import { documentProposalChanged } from '@/infra/realtime/index.ts';
import {
  assertPlanningBaseRev,
  assertProposalOpenQuota,
  loadFreshWorkingStateDoc,
  planningRevConflict,
  type ResolvedPlanningDoc,
  resolvePlanningDoc,
} from '@/modules/planning-proposal/planning-doc-helpers.ts';
import {
  type AnyPlanningOp,
  buildOpsPayload,
} from '@/modules/planning-proposal/planning-ops-dispatcher.ts';
import {
  PlanningLive,
  PlanningScope,
} from '@/modules/planning-proposal/planning-runtime.ts';
import {
  commitDirectPlanningOps,
  type DirectCommitResult,
  type StagedProposal,
  stagePlanningClone,
} from '@/modules/planning-proposal/planning-stage-clone.ts';
import {
  assertSplitUnchanged,
  partitionPlanningOps,
  PlanningSplitChangedError,
} from '@/modules/planning-proposal/planning-write-split.ts';
import {
  effectivePlanningWritePolicy,
  readProjectSettings,
} from '@/modules/project/project-settings.ts';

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

interface PlanningEditRequest {
  input: PlanningEditInput;
  policy: PlanningWritePolicy;
}

interface SplitPayloads {
  directPayload: DocumentProposalOpsPayload | null;
  proposedPayload: DocumentProposalOpsPayload | null;
  /** 열린 문서로 다시 나눠 결과가 같은지 본다 */
  assertWritable: (doc: Y.Doc) => void;
}

/** 쓰는 사이 문서가 계속 바뀔 때 다시 나눠 보는 횟수 */
const MAX_SPLIT_ATTEMPTS = 3;

interface ProposalCreateReq {
  baseRev: string;
  intent: string;
  staged: StagedProposal;
}

function mergeStaged(
  staged: StagedProposal | null,
  applied: DirectCommitResult | null,
): StagedProposal | null {
  if (!staged) {
    return null;
  }
  return applied?.postDirectProposal
    ? { ...staged, ...applied.postDirectProposal }
    : staged;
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
    return this.runtime.mutex.run(docInfo.id, () =>
      this.editWithCurrentSplit(
        tenant,
        docInfo,
        { input, policy },
        { userId: actor.userId, grant },
      ),
    );
  }

  /** 사람의 편집은 잠금 밖이라 나눈 뒤에도 문서가 바뀔 수 있다. 그러면 지금 상태로 처음부터 다시 나눈다 */
  private async editWithCurrentSplit(
    ...args: Parameters<PlanningAgentWriteService['executeEditUnderMutex']>
  ): Promise<PlanningAgentEditResult> {
    for (let attempt = 1; attempt <= MAX_SPLIT_ATTEMPTS; attempt += 1) {
      try {
        return await this.executeEditUnderMutex(...args);
      } catch (error) {
        if (!(error instanceof PlanningSplitChangedError)) {
          throw error;
        }
      }
    }
    throw planningRevConflict(null);
  }

  /** 이 문서의 지금 상태로 바로 반영분과 제안분을 나눈다 */
  private splitPayloads(
    doc: Y.Doc,
    { input, policy }: PlanningEditRequest,
  ): SplitPayloads {
    const { kind, ops } = input;
    const payload = buildOpsPayload(kind, ops);
    const split = partitionPlanningOps(doc, policy, payload);
    const { directOps, proposedOps } = split;
    return {
      directPayload:
        directOps.length > 0 ? buildOpsPayload(kind, directOps) : null,
      proposedPayload:
        proposedOps.length > 0 ? buildOpsPayload(kind, proposedOps) : null,
      assertWritable: (current) =>
        assertSplitUnchanged(
          split,
          partitionPlanningOps(current, policy, payload),
        ),
    };
  }

  private async commitAndPersist(
    tenant: TenantClient,
    docInfo: ResolvedPlanningDoc,
    req: {
      intent: string;
      policy: string;
      payloads: SplitPayloads;
      staged: StagedProposal | null;
      previousContent: DocumentContent | null;
    },
    actor: { userId: string; grant: AgentGrantContext },
  ): Promise<PlanningAgentEditResult> {
    const { directPayload, assertWritable } = req.payloads;
    const applied = directPayload
      ? await commitDirectPlanningOps(this.runtime.live, {
          docInfo,
          payload: directPayload,
          proposedPayload: req.staged?.payload ?? null,
          assertWritable,
          actor: {
            userId: actor.userId,
            grantId: actor.grant.grantId,
            previousContent: req.previousContent,
          },
        })
      : null;
    const finalStaged = mergeStaged(req.staged, applied);
    const proposal = finalStaged
      ? await this.persistProposalRow(
          tenant,
          docInfo,
          {
            baseRev: applied?.rev ?? finalStaged.baseRev,
            intent: req.intent,
            staged: finalStaged,
          },
          actor,
        )
      : null;
    return {
      documentId: docInfo.id,
      kind: docInfo.kind,
      policy: req.policy,
      applied: applied?.summary ?? null,
      proposal,
    };
  }

  private async executeEditUnderMutex(
    tenant: TenantClient,
    docInfo: ResolvedPlanningDoc,
    req: PlanningEditRequest,
    actor: { userId: string; grant: AgentGrantContext },
  ): Promise<PlanningAgentEditResult> {
    const work = await loadFreshWorkingStateDoc(
      tenant,
      { live: this.runtime.live, seed: this.runtime.seed },
      docInfo,
    );
    try {
      assertPlanningBaseRev(req.input.baseRev, work.rev);
      const payloads = this.splitPayloads(work.doc, req);
      const { directPayload, proposedPayload } = payloads;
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
          payloads,
          staged,
          previousContent: work.content,
        },
        actor,
      );
    } finally {
      work.doc.destroy();
    }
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
