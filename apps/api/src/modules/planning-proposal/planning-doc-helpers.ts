import { HttpStatus } from '@nestjs/common';
import { checkDocument, ensureSchemaVersion } from '@polaris/doc-model';
import {
  type DocumentProposalOpsPayload,
  DocumentProposalStatus,
  ErrorCode,
  PlanningKind,
} from '@polaris/schema';
import * as Y from 'yjs';
import { AppError, notFoundError } from '@/common/errors/app-error.ts';
import type { TenantClient } from '@/infra/prisma/index.ts';
import { documentHash } from '@/modules/document/document-hash.ts';
import type { DocumentSeedService } from '@/modules/document/document-seed.service.ts';
import type { PlanningOpApplyResult } from '@/modules/planning-proposal/planning-ops-common.ts';
import { applyPlanningPayload } from '@/modules/planning-proposal/planning-ops-dispatcher.ts';
import type { LiveDocuments } from '@/modules/document/live-documents.ts';

const DOCUMENT_NOT_FOUND = '기획 문서를 찾을 수 없습니다.';
const VALIDATION_ERROR = '문서 검증에 실패했습니다.';
const REV_CONFLICT =
  '문서가 다른 변경으로 수정되었습니다. 다시 읽고 시도하세요.';
const OPEN_LIMIT_EXCEEDED = '문서당 열린 제안 한도를 초과했습니다.';

export interface ResolvedPlanningDoc {
  id: string;
  projectId: string;
  workspaceId: string;
  kind: PlanningKind;
  dbState: Uint8Array | null;
  dbHash: string | null;
}

export async function resolvePlanningDoc(
  tenant: TenantClient,
  ref: {
    workspaceId: string;
    projectId: string;
    kind: PlanningKind;
    documentId?: string;
  },
): Promise<ResolvedPlanningDoc> {
  const row = await tenant.document.findFirst({
    where: {
      projectId: ref.projectId,
      deletedAt: null,
      ...(ref.documentId ? { id: ref.documentId } : { type: ref.kind }),
    },
    select: { id: true, type: true },
  });
  if (!row || row.type !== ref.kind) {
    throw notFoundError(DOCUMENT_NOT_FOUND);
  }
  return {
    id: row.id,
    projectId: ref.projectId,
    workspaceId: ref.workspaceId,
    kind: PlanningKind.parse(row.type),
    dbState: null,
    dbHash: null,
  };
}

/** 잠금 안에서 DB 최신 상태(또는 열린 Y.Doc)를 다시 읽어 작업 사본을 만든다 (W14-05 #2) */
export async function loadFreshWorkingStateDoc(
  tenant: TenantClient,
  deps: { live: LiveDocuments; seed: DocumentSeedService },
  docInfo: ResolvedPlanningDoc,
): Promise<{ doc: Y.Doc; state: Uint8Array; rev: string | null }> {
  const content = await tenant.documentContent.findUnique({
    where: { documentId: docInfo.id },
    select: { state: true, contentHash: true },
  });
  return loadWorkingStateDoc(deps, {
    ...docInfo,
    dbState: content?.state ?? null,
    dbHash: content?.contentHash ?? null,
  });
}

export function assertPlanningBaseRev(
  expected: string | undefined,
  current: string | null,
): void {
  if (expected !== undefined && expected !== current) {
    throw new AppError(
      ErrorCode.DocumentRevConflict,
      HttpStatus.CONFLICT,
      REV_CONFLICT,
      { current: { rev: current } },
    );
  }
}

export async function loadWorkingStateDoc(
  deps: { live: LiveDocuments; seed: DocumentSeedService },
  docInfo: ResolvedPlanningDoc,
): Promise<{ doc: Y.Doc; state: Uint8Array; rev: string | null }> {
  const openDoc = deps.live.open(docInfo.id);
  const work = new Y.Doc({ gc: true });
  const rawState = openDoc ? Y.encodeStateAsUpdate(openDoc) : docInfo.dbState;
  if (rawState) {
    Y.applyUpdate(work, rawState);
  }
  ensureSchemaVersion(work);
  if (!rawState) {
    await deps.seed.seed(
      {
        workspaceId: docInfo.workspaceId,
        projectId: docInfo.projectId,
        documentId: docInfo.id,
        documentType: docInfo.kind,
      },
      work,
      undefined,
      true,
    );
  }
  const check = checkDocument(work, docInfo.kind);
  const rev = check.ok ? documentHash(check.content) : docInfo.dbHash;
  return { doc: work, state: Y.encodeStateAsUpdate(work), rev };
}

export function validatePlanningClone(
  baseState: Uint8Array,
  payload: DocumentProposalOpsPayload,
): { result: PlanningOpApplyResult; nextState: Uint8Array; nextRev: string } {
  const clone = new Y.Doc({ gc: true });
  try {
    Y.applyUpdate(clone, baseState);
    ensureSchemaVersion(clone);
    const result = applyPlanningPayload(clone, payload);
    const check = checkDocument(clone, payload.kind);
    if (!check.ok) {
      throw new AppError(
        ErrorCode.DocumentValidationFailed,
        HttpStatus.BAD_REQUEST,
        VALIDATION_ERROR,
        {
          errors: check.paths.map((path) => ({
            path,
            message: VALIDATION_ERROR,
          })),
        },
      );
    }
    return {
      result,
      nextState: Y.encodeStateAsUpdate(clone),
      nextRev: documentHash(check.content),
    };
  } finally {
    clone.destroy();
  }
}

export async function snapshotAnchorHashes(
  tenant: TenantClient,
  documentId: string,
  anchorItemKeys: readonly string[],
): Promise<Record<string, string>> {
  if (anchorItemKeys.length === 0) {
    return {};
  }
  const rows = await tenant.anchor.findMany({
    where: {
      documentId,
      itemKey: { in: [...anchorItemKeys] },
      deleted: false,
    },
    select: { itemKey: true, contentHash: true },
  });
  return Object.fromEntries(
    rows
      .filter((r): r is { itemKey: string; contentHash: string } =>
        Boolean(r.contentHash),
      )
      .map((r) => [r.itemKey, r.contentHash]),
  );
}

export async function assertProposalOpenQuota(
  tenant: TenantClient,
  documentId: string,
  limit: number,
): Promise<void> {
  const count = await tenant.documentProposal.count({
    where: { documentId, status: DocumentProposalStatus.enum.open },
  });
  if (count >= limit) {
    throw new AppError(
      ErrorCode.ProposalLimitExceeded,
      HttpStatus.CONFLICT,
      `${OPEN_LIMIT_EXCEEDED} (최대 ${limit}개)`,
    );
  }
}

export async function detectAnchorConflicts(
  tenant: TenantClient,
  documentId: string,
  baseHashesRaw: unknown,
): Promise<string[]> {
  if (typeof baseHashesRaw !== 'object' || baseHashesRaw === null) {
    return [];
  }
  const baseHashes = baseHashesRaw as Record<string, string>;
  const keys = Object.keys(baseHashes);
  if (keys.length === 0) {
    return [];
  }
  const currentRows = await tenant.anchor.findMany({
    where: { documentId, itemKey: { in: keys }, deleted: false },
    select: { itemKey: true, contentHash: true },
  });
  const currentMap = new Map(
    currentRows.map((r) => [r.itemKey, r.contentHash]),
  );
  const conflicted: string[] = [];
  for (const [itemKey, expectedHash] of Object.entries(baseHashes)) {
    if (currentMap.get(itemKey) !== expectedHash) {
      conflicted.push(itemKey);
    }
  }
  return conflicted;
}
