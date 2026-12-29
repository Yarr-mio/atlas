import { HttpStatus } from '@nestjs/common';
import { checkDocument, ensureSchemaVersion } from '@polaris/doc-model';
import type { DocumentContent } from '@polaris/schema';
import {
  DocumentProposalStatus,
  ErrorCode,
  PlanningKind,
} from '@polaris/schema';
import * as Y from 'yjs';
import { AppError, notFoundError } from '@/common/errors/app-error.ts';
import type { TenantClient } from '@/infra/prisma/index.ts';
import { documentHash } from '@/modules/document/document-hash.ts';
import type { DocumentSeedService } from '@/modules/document/document-seed.service.ts';
import type { LiveDocuments } from '@/modules/document/live-documents.ts';

const DOCUMENT_NOT_FOUND = '기획 문서를 찾을 수 없습니다.';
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

/** 잠금 안에서 열린 Y.Doc(있으면 DB 조회 생략) 또는 DB 최신 상태로 작업 사본을 만든다 (W14-05 #2) */
export async function loadFreshWorkingStateDoc(
  tenant: TenantClient,
  deps: { live: LiveDocuments; seed: DocumentSeedService },
  docInfo: ResolvedPlanningDoc,
): Promise<{
  doc: Y.Doc;
  content: DocumentContent | null;
  rev: string | null;
}> {
  const openDoc = deps.live.open(docInfo.id);
  if (openDoc) {
    return loadWorkingStateDoc(deps, docInfo, openDoc);
  }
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

export const planningRevConflict = (current: string | null): AppError =>
  new AppError(
    ErrorCode.DocumentRevConflict,
    HttpStatus.CONFLICT,
    REV_CONFLICT,
    { current: { rev: current } },
  );

export function assertPlanningBaseRev(
  expected: string | undefined,
  current: string | null,
): void {
  if (expected !== undefined && expected !== current) {
    throw planningRevConflict(current);
  }
}

export async function loadWorkingStateDoc(
  deps: { live: LiveDocuments; seed: DocumentSeedService },
  docInfo: ResolvedPlanningDoc,
  knownOpenDoc?: Y.Doc | null,
): Promise<{
  doc: Y.Doc;
  content: DocumentContent | null;
  rev: string | null;
}> {
  const openDoc =
    knownOpenDoc !== undefined ? knownOpenDoc : deps.live.open(docInfo.id);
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
  const canReuseHash =
    !openDoc && docInfo.dbState !== null && docInfo.dbHash !== null;
  let rev = docInfo.dbHash;
  if (check.ok && !canReuseHash) {
    rev = documentHash(check.content);
  }
  return { doc: work, content: check.ok ? check.content : null, rev };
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
