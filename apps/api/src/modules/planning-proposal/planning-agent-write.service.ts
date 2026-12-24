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
import * as Y from 'yjs';
import { AppError } from '@/common/errors/app-error.ts';
import type { Prisma, TenantClient } from '@/infra/prisma/index.ts';
import { documentProposalChanged } from '@/infra/realtime/index.ts';
import { documentHash } from '@/modules/document/document-hash.ts';
import type { StoreMeta } from '@/modules/document/document-store-steps.ts';
import {
  assertPlanningBaseRev,
  assertProposalOpenQuota,
  loadFreshWorkingStateDoc,
  type ResolvedPlanningDoc,
  resolvePlanningDoc,
  validatePlanningClone,
} from '@/modules/planning-proposal/planning-doc-helpers.ts';
import {
  type AnyPlanningOp,
  applyPlanningPayload,
  buildOpsPayload,
  partitionPlanningOps,
  summarizePlanningPayload,
} from '@/modules/planning-proposal/planning-ops-dispatcher.ts';
import {
  PlanningLive,
  PlanningScope,
} from '@/modules/planning-proposal/planning-runtime.ts';
import { computeProposalTargetHashes } from '@/modules/planning-proposal/planning-target-hashes.ts';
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
  baseState: Uint8Array;
  baseRev: string;
  intent: string;
  payload: DocumentProposalOpsPayload;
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

  private async preparePayloads(
    tenant: TenantClient,
    docInfo: ResolvedPlanningDoc,
    workState: Uint8Array,
    req: {
      input: PlanningEditInput;
      directOps: AnyPlanningOp[];
      proposedOps: AnyPlanningOp[];
    },
  ) {
    const directPayload =
      req.directOps.length > 0
        ? buildOpsPayload(req.input.kind, req.directOps)
        : null;
    const proposedPayload =
      req.proposedOps.length > 0
        ? buildOpsPayload(req.input.kind, req.proposedOps)
        : null;
    const directChecked = directPayload
      ? validatePlanningClone(workState, directPayload)
      : null;
    if (proposedPayload) {
      await assertProposalOpenQuota(
        tenant,
        docInfo.id,
        DOCUMENT_PROPOSAL_OPEN_LIMIT,
      );
      validatePlanningClone(
        directChecked ? directChecked.nextState : workState,
        proposedPayload,
      );
    }
    return { directPayload, proposedPayload };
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
      const { directPayload, proposedPayload } = await this.preparePayloads(
        tenant,
        docInfo,
        work.state,
        req,
      );
      const applied = directPayload
        ? await this.commitDirectOps(docInfo, directPayload, {
            userId: actor.userId,
            grantId: actor.grant.grantId,
          })
        : null;
      const proposal = proposedPayload
        ? await this.persistProposalRow(
            tenant,
            docInfo,
            {
              baseState: applied ? applied.nextState : work.state,
              baseRev: applied?.rev ?? work.rev ?? '',
              intent: req.input.intent,
              payload: proposedPayload,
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
    payload: DocumentProposalOpsPayload,
    actor: { userId: string; grantId: string },
  ) {
    let changeId: string | null = null;
    let rev = '';
    let createdIds: string[] = [];
    let postDirectState: Uint8Array = new Uint8Array();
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
        if (!check.ok) {
          throw new AppError(
            ErrorCode.DocumentValidationFailed,
            HttpStatus.BAD_REQUEST,
            VALIDATION_ERROR,
          );
        }
        rev = documentHash(check.content);
        postDirectState = Y.encodeStateAsUpdate(doc);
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
      nextState: postDirectState,
      rev,
      summary: { opsCount: payload.ops.length, changeId, rev, createdIds },
    };
  }

  private async persistProposalRow(
    tenant: TenantClient,
    docInfo: ResolvedPlanningDoc,
    req: ProposalCreateReq,
    actor: { userId: string; grant: AgentGrantContext },
  ) {
    const temp = new Y.Doc();
    try {
      Y.applyUpdate(temp, req.baseState);
      const baseAnchorHashes = computeProposalTargetHashes(temp, req.payload);
      const changes = summarizePlanningPayload(req.payload, temp);
      const row = await tenant.documentProposal.create({
        data: {
          workspaceId: docInfo.workspaceId,
          documentId: docInfo.id,
          grantId: actor.grant.grantId,
          userId: actor.userId,
          clientName: actor.grant.clientName,
          baseRev: req.baseRev,
          baseAnchorHashes: baseAnchorHashes as Prisma.InputJsonValue,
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
        changes,
      };
    } finally {
      temp.destroy();
    }
  }
}
