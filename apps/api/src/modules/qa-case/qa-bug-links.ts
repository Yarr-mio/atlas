import { HttpStatus } from '@nestjs/common';
import { projectQaTc } from '@polaris/doc-model';
import {
  DevDocExternalLinkKind,
  ErrorCode,
  LinkTargetKind,
  parseGitHubLink,
  qaBugTcNumber,
  qaCaseKey,
  type QaBugLinkInput,
  QaBugLinkKind,
  QaTcContent,
} from '@polaris/schema';
import { AppError } from '@/common/errors/app-error.ts';
import type { TenantClient } from '@/infra/prisma/index.ts';
import { storedQaTcDoc } from '@/modules/qa-case/qa-tc-state.ts';

const LINK_INVALID = '같은 프로젝트의 연결만 붙일 수 있습니다.';

type LinkTx = Pick<
  TenantClient,
  'anchor' | 'devDoc' | 'devBranch' | 'qaCase' | 'qaTcWorkbook'
>;

export interface ResolvedBugLink {
  kind: QaBugLinkInput['kind'];
  qaCaseId: string | null;
  sheetId: string | null;
  rowId: string | null;
  tcNumber: string | null;
  tcName: string | null;
  documentId: string | null;
  itemKey: string | null;
  devDocId: string | null;
  devBranchId: string | null;
  githubUrl: string | null;
  label: string;
}

function linkInvalid(): AppError {
  return new AppError(
    ErrorCode.QaBugLinkInvalid,
    HttpStatus.BAD_REQUEST,
    LINK_INVALID,
  );
}

function emptyLink(
  kind: QaBugLinkInput['kind'],
  label: string,
): ResolvedBugLink {
  return {
    kind,
    qaCaseId: null,
    sheetId: null,
    rowId: null,
    tcNumber: null,
    tcName: null,
    documentId: null,
    itemKey: null,
    devDocId: null,
    devBranchId: null,
    githubUrl: null,
    label,
  };
}

async function resolveTc(
  tx: LinkTx,
  projectId: string,
  link: Extract<QaBugLinkInput, { kind: 'tc' }>,
): Promise<ResolvedBugLink> {
  const qaCase = await tx.qaCase.findFirst({
    where: { id: link.qaCaseId, projectId },
    select: { id: true, seq: true },
  });
  if (!qaCase) {
    throw linkInvalid();
  }
  const workbook = await tx.qaTcWorkbook.findFirst({
    where: { qaCaseId: qaCase.id },
  });
  if (!workbook) {
    throw linkInvalid();
  }
  const content = QaTcContent.parse(projectQaTc(storedQaTcDoc(workbook)));
  const sheet = content.sheets.find((item) => item.id === link.sheetId);
  const index = sheet?.rows.findIndex((item) => item.id === link.rowId) ?? -1;
  const row = index >= 0 ? sheet?.rows[index] : undefined;
  if (!sheet || !row) {
    throw linkInvalid();
  }
  const tcNumber = qaBugTcNumber(index);
  const tcName = row.name;
  return {
    ...emptyLink(
      QaBugLinkKind.enum.tc,
      `${qaCaseKey(qaCase.seq)} · ${tcNumber}`,
    ),
    qaCaseId: qaCase.id,
    sheetId: sheet.id,
    rowId: row.id,
    tcNumber,
    tcName,
  };
}

async function resolvePlanning(
  tx: LinkTx,
  projectId: string,
  link: Extract<QaBugLinkInput, { kind: 'planning' }>,
): Promise<ResolvedBugLink> {
  const row = await tx.anchor.findFirst({
    where: {
      documentId: link.anchor.documentId,
      itemKey: link.anchor.itemKey,
      deleted: false,
      kind: { in: [...LinkTargetKind.options] },
      document: { projectId, deletedAt: null },
    },
    select: { label: true, code: true },
  });
  if (!row) {
    throw linkInvalid();
  }
  const label =
    [row.code, row.label].filter((part) => part).join(' · ') || row.label;
  return {
    ...emptyLink(QaBugLinkKind.enum.planning, label),
    documentId: link.anchor.documentId,
    itemKey: link.anchor.itemKey,
  };
}

async function resolveDoc(
  tx: LinkTx,
  projectId: string,
  link: Extract<QaBugLinkInput, { kind: 'dev_doc' }>,
): Promise<ResolvedBugLink> {
  const row = await tx.devDoc.findFirst({
    where: { id: link.devDocId, projectId, deletedAt: null },
    select: { title: true },
  });
  if (!row) {
    throw linkInvalid();
  }
  return {
    ...emptyLink(QaBugLinkKind.enum.dev_doc, row.title),
    devDocId: link.devDocId,
  };
}

async function resolveBranch(
  tx: LinkTx,
  projectId: string,
  link: Extract<QaBugLinkInput, { kind: 'branch' }>,
): Promise<ResolvedBugLink> {
  const row = await tx.devBranch.findFirst({
    where: { id: link.devBranchId, projectId },
    select: { name: true },
  });
  if (!row) {
    throw linkInvalid();
  }
  return {
    ...emptyLink(QaBugLinkKind.enum.branch, row.name),
    devBranchId: link.devBranchId,
  };
}

function resolveGitHub(
  link: Extract<QaBugLinkInput, { kind: 'github_pr' }>,
): ResolvedBugLink {
  const parsed = parseGitHubLink(link.url);
  if (!parsed || parsed.kind !== DevDocExternalLinkKind.enum.github_pr) {
    throw linkInvalid();
  }
  return {
    ...emptyLink(
      QaBugLinkKind.enum.github_pr,
      `${parsed.owner}/${parsed.name}#${parsed.number}`,
    ),
    githubUrl: parsed.url,
  };
}

/** 연결 대상을 같은 프로젝트인지 보고 저장 값으로 바꿈 */
export async function resolveBugLinks(
  tx: LinkTx,
  projectId: string,
  links: readonly QaBugLinkInput[],
): Promise<ResolvedBugLink[]> {
  const resolved: ResolvedBugLink[] = [];
  for (const link of links) {
    if (link.kind === QaBugLinkKind.enum.tc) {
      resolved.push(await resolveTc(tx, projectId, link));
    } else if (link.kind === QaBugLinkKind.enum.planning) {
      resolved.push(await resolvePlanning(tx, projectId, link));
    } else if (link.kind === QaBugLinkKind.enum.dev_doc) {
      resolved.push(await resolveDoc(tx, projectId, link));
    } else if (link.kind === QaBugLinkKind.enum.branch) {
      resolved.push(await resolveBranch(tx, projectId, link));
    } else {
      resolved.push(resolveGitHub(link));
    }
  }
  return resolved;
}

function snapshotTc(link: {
  tcNumber: string | null;
  tcName: string | null;
  label: string;
}): {
  label: string;
  deleted: boolean;
  tcNumber: string;
  tcName: string;
} {
  return {
    label: link.label,
    deleted: true,
    tcNumber: link.tcNumber ?? '',
    tcName: link.tcName ?? '',
  };
}

function liveFromWorkbook(
  seq: number,
  content: ReturnType<typeof QaTcContent.parse>,
  link: {
    sheetId: string;
    rowId: string;
    tcNumber: string | null;
    tcName: string | null;
    label: string;
  },
) {
  const snapshot = snapshotTc(link);
  const sheet = content.sheets.find((item) => item.id === link.sheetId);
  const index = sheet?.rows.findIndex((item) => item.id === link.rowId) ?? -1;
  if (!sheet || index < 0) {
    return {
      ...snapshot,
      label: `${qaCaseKey(seq)} · ${snapshot.tcNumber}`,
    };
  }
  const tcNumber = qaBugTcNumber(index);
  return {
    label: `${qaCaseKey(seq)} · ${tcNumber}`,
    deleted: false,
    tcNumber,
    tcName: sheet.rows[index]?.name ?? snapshot.tcName,
  };
}

/** 행이 남아 있으면 현재 TC 번호, 없으면 사본 */
export async function liveTcLabel(
  tx: LinkTx,
  projectId: string,
  link: {
    qaCaseId: string | null;
    sheetId: string | null;
    rowId: string | null;
    tcNumber: string | null;
    tcName: string | null;
    label: string;
  },
): Promise<{
  label: string;
  deleted: boolean;
  tcNumber: string;
  tcName: string;
}> {
  if (!link.qaCaseId || !link.sheetId || !link.rowId) {
    return snapshotTc(link);
  }
  const qaCase = await tx.qaCase.findFirst({
    where: { id: link.qaCaseId, projectId },
    select: { seq: true },
  });
  const workbook = await tx.qaTcWorkbook.findFirst({
    where: { qaCaseId: link.qaCaseId },
  });
  if (!qaCase || !workbook) {
    return snapshotTc(link);
  }
  return liveFromWorkbook(
    qaCase.seq,
    QaTcContent.parse(projectQaTc(storedQaTcDoc(workbook))),
    { ...link, sheetId: link.sheetId, rowId: link.rowId },
  );
}
