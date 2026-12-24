import { HttpStatus } from '@nestjs/common';
import {
  AgentGrantType,
  type DocumentProposalItem,
  DocumentProposalOpsPayload,
  type DocumentProposalParam,
  DocumentProposalStatus,
  ErrorCode,
  PlanningKind,
  SseOp,
} from '@polaris/schema';
import { AppError, notFoundError } from '@/common/errors/app-error.ts';
import type { TenantClient } from '@/infra/prisma/index.ts';
import { documentProposalChanged } from '@/infra/realtime/index.ts';
import type { StoreMeta } from '@/modules/document/document-store-steps.ts';
import {
  detectAnchorConflicts,
  loadWorkingStateDoc,
  validatePlanningClone,
} from '@/modules/planning-proposal/planning-doc-helpers.ts';
import {
  applyPlanningPayload,
  summarizePlanningPayload,
} from '@/modules/planning-proposal/planning-ops-dispatcher.ts';
import type { PlanningLive } from '@/modules/planning-proposal/planning-runtime.ts';

const PROPOSAL_NOT_FOUND = '제안을 찾을 수 없습니다.';
const PROPOSAL_NOT_OPEN = '이미 처리된 제안입니다.';
const PROPOSAL_CONFLICT =
  '제안 이후 대상 항목이 변경되어 수락할 수 없습니다. 거절 후 다시 요청하세요.';
const VALIDATION_ERROR = '문서 검증에 실패했습니다.';

export const PROPOSAL_SELECT = {
  id: true,
  documentId: true,
  status: true,
  intent: true,
  baseRev: true,
  baseAnchorHashes: true,
  opsJson: true,
  clientName: true,
  userId: true,
  grantId: true,
  resolvedAt: true,
  createdAt: true,
  author: { select: { id: true, name: true } },
  grant: { select: { grantType: true, name: true, clientName: true } },
  resolver: { select: { id: true, name: true } },
  document: { select: { type: true, projectId: true } },
} as const;

export interface ProposalRow {
  id: string;
  documentId: string;
  status: DocumentProposalStatus;
  intent: string;
  baseRev: string;
  baseAnchorHashes: unknown;
  opsJson: unknown;
  clientName: string | null;
  userId: string;
  grantId: string | null;
  resolvedAt: Date | null;
  createdAt: Date;
  author: { id: string; name: string };
  grant: {
    grantType: AgentGrantType;
    name: string;
    clientName: string | null;
  } | null;
  resolver: { id: string; name: string } | null;
  document: {
    type: string;
    projectId: string;
    content?: { state: Uint8Array; contentHash: string | null } | null;
  };
}

function viaOf(row: ProposalRow): string | null {
  if (!row.grant) return row.clientName;
  return row.grant.grantType === AgentGrantType.enum.pat
    ? row.grant.name
    : (row.grant.clientName ?? row.grant.name);
}

export function toProposalItem(
  row: ProposalRow,
  conflictAnchors: string[],
): DocumentProposalItem {
  const payload = DocumentProposalOpsPayload.parse(row.opsJson);
  const conflicted =
    row.status === DocumentProposalStatus.enum.conflicted ||
    (row.status === DocumentProposalStatus.enum.open &&
      conflictAnchors.length > 0);
  return {
    id: row.id,
    documentId: row.documentId,
    kind: PlanningKind.parse(row.document.type),
    status: conflicted
      ? DocumentProposalStatus.enum.conflicted
      : DocumentProposalStatus.parse(row.status),
    intent: row.intent,
    baseRev: row.baseRev,
    opsCount: payload.ops.length,
    changes: summarizePlanningPayload(payload),
    author: { userId: row.author.id, name: row.author.name, via: viaOf(row) },
    conflicted,
    conflictAnchors,
    resolvedBy: row.resolver
      ? { userId: row.resolver.id, name: row.resolver.name }
      : null,
    resolvedAt: row.resolvedAt?.toISOString() ?? null,
    createdAt: row.createdAt.toISOString(),
  };
}

export async function loadOpenProposal(
  tenant: TenantClient,
  projectId: string,
  params: DocumentProposalParam,
): Promise<{
  row: ProposalRow;
  payload: DocumentProposalOpsPayload;
  kind: PlanningKind;
}> {
  const row = (await tenant.documentProposal.findFirst({
    where: {
      id: params.proposalId,
      documentId: params.documentId,
      document: { projectId, deletedAt: null },
    },
    select: {
      ...PROPOSAL_SELECT,
      document: {
        select: {
          type: true,
          projectId: true,
          content: { select: { state: true, contentHash: true } },
        },
      },
    },
  })) as unknown as ProposalRow | null;
  if (!row) throw notFoundError(PROPOSAL_NOT_FOUND);
  if (row.status !== DocumentProposalStatus.enum.open) {
    throw new AppError(
      ErrorCode.ProposalNotOpen,
      HttpStatus.CONFLICT,
      PROPOSAL_NOT_OPEN,
    );
  }
  const conflicts = await detectAnchorConflicts(
    tenant,
    row.documentId,
    row.baseAnchorHashes,
  );
  if (conflicts.length > 0) {
    await tenant.documentProposal.update({
      where: { id: row.id },
      data: { status: DocumentProposalStatus.enum.conflicted },
    });
    throw new AppError(
      ErrorCode.ProposalConflict,
      HttpStatus.CONFLICT,
      PROPOSAL_CONFLICT,
      { current: { conflictAnchors: conflicts } },
    );
  }
  return {
    row,
    payload: DocumentProposalOpsPayload.parse(row.opsJson),
    kind: PlanningKind.parse(row.document.type),
  };
}

async function markProposalAccepted(
  tx: Parameters<
    NonNullable<Parameters<PlanningLive['live']['replace']>[0]['record']>
  >[0],
  proposalId: string,
  userId: string,
): Promise<void> {
  const { count } = await tx.documentProposal.updateMany({
    where: { id: proposalId, status: DocumentProposalStatus.enum.open },
    data: {
      status: DocumentProposalStatus.enum.accepted,
      resolvedBy: userId,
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
}

async function validateAcceptedClone(
  runtime: PlanningLive,
  actor: { workspaceId: string },
  projectId: string,
  loaded: {
    row: ProposalRow;
    payload: DocumentProposalOpsPayload;
    kind: PlanningKind;
  },
): Promise<void> {
  const work = await loadWorkingStateDoc(
    { live: runtime.live, seed: runtime.seed },
    {
      id: loaded.row.documentId,
      projectId,
      workspaceId: actor.workspaceId,
      kind: loaded.kind,
      dbState: loaded.row.document.content?.state ?? null,
      dbHash: loaded.row.document.content?.contentHash ?? null,
    },
  );
  try {
    validatePlanningClone(work.state, loaded.payload);
  } finally {
    work.doc.destroy();
  }
}

export async function commitAcceptedProposal(
  runtime: PlanningLive,
  actor: { workspaceId: string; userId: string },
  projectId: string,
  loaded: {
    row: ProposalRow;
    payload: DocumentProposalOpsPayload;
    kind: PlanningKind;
  },
) {
  const { row, payload, kind } = loaded;
  await validateAcceptedClone(runtime, actor, projectId, loaded);
  let changeId: string | null = null;
  const meta: StoreMeta = {
    actor: { userId: row.userId, viaGrantId: row.grantId },
    onChangeCreated: (id) => {
      changeId = id;
    },
  };
  const stored = await runtime.live.replace({
    target: {
      workspaceId: actor.workspaceId,
      projectId,
      documentId: row.documentId,
      documentType: kind,
    },
    userId: actor.userId,
    keepUndo: true,
    write: (doc) => {
      const applied = applyPlanningPayload(doc, payload);
      if (applied.inverseOps.length > 0) {
        meta.inverseOps = { version: 1, ops: applied.inverseOps };
      }
    },
    meta,
    record: (tx) => markProposalAccepted(tx, row.id, actor.userId),
  });
  if (!stored.ok) {
    throw new AppError(
      ErrorCode.DocumentValidationFailed,
      HttpStatus.BAD_REQUEST,
      VALIDATION_ERROR,
    );
  }
  runtime.bus.publish(
    actor.workspaceId,
    documentProposalChanged(
      projectId,
      row.documentId,
      row.id,
      SseOp.enum.updated,
    ),
  );
  return {
    proposalId: row.id,
    status: DocumentProposalStatus.enum.accepted,
    changeId,
  };
}
