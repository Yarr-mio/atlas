import {
  PlanningKind,
  qaBugKey,
  qaCaseKey,
  type QaBugReport,
  QaBugLinkKind,
} from '@polaris/schema';
import type { TenantClient } from '@/infra/prisma/index.ts';
import { liveTcLabel } from '@/modules/qa-case/qa-bug-links.ts';
import type { QaTcWorkbookCache } from '@/modules/qa-case/qa-bug-tc-cache.ts';

const PERSON = { select: { id: true, name: true } } as const;

export const BUG_INCLUDE = {
  creator: PERSON,
  assignee: PERSON,
  links: { orderBy: { pos: 'asc' as const } },
  attachments: { orderBy: { pos: 'asc' as const } },
};

export const BUG_DETAIL_INCLUDE = {
  ...BUG_INCLUDE,
  assigner: PERSON,
  fixes: {
    orderBy: { round: 'asc' as const },
    include: { creator: PERSON, failActor: PERSON, verifier: PERSON },
  },
  activities: {
    orderBy: { createdAt: 'asc' as const },
    include: { actor: PERSON },
  },
};

export type QaBugRow = {
  id: string;
  seq: number;
  kind: QaBugReport['kind'];
  title: string;
  featureArea: string | null;
  severity: QaBugReport['severity'];
  environment: QaBugReport['environment'];
  ownerPart: QaBugReport['ownerPart'];
  status: QaBugReport['status'];
  reopened: boolean;
  urgent: boolean;
  qaCaseId: string | null;
  qaCaseSeq: number | null;
  deviceInfo: string | null;
  repro: QaBugReport['repro'];
  reproSteps: string | null;
  expectedResult: string | null;
  actualResult: string | null;
  currentUi: string | null;
  expectedAfter: string | null;
  wantedChange: string | null;
  requestReason: string | null;
  keepImpact: string | null;
  symptom: string | null;
  impactScope: string | null;
  followUp: string | null;
  urgentAction: string | null;
  rootAction: string | null;
  createdAt: Date;
  updatedAt: Date;
  creator: { id: string; name: string };
  assignee: { id: string; name: string } | null;
  links: {
    id: string;
    kind: QaBugReport['links'][number]['kind'];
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
  }[];
  attachments: { id: string; assetId: string; fileName: string }[];
};

type ViewTx = Pick<
  TenantClient,
  'qaCase' | 'qaTcWorkbook' | 'anchor' | 'devDoc' | 'devBranch'
>;

async function linkDeleted(
  tx: ViewTx,
  projectId: string,
  link: QaBugRow['links'][number],
): Promise<boolean> {
  if (link.kind === QaBugLinkKind.enum.dev_doc) {
    if (!link.devDocId) {
      return true;
    }
    const row = await tx.devDoc.findFirst({
      where: { id: link.devDocId, projectId, deletedAt: null },
      select: { id: true },
    });
    return row === null;
  }
  if (link.kind === QaBugLinkKind.enum.branch) {
    if (!link.devBranchId) {
      return true;
    }
    const row = await tx.devBranch.findFirst({
      where: { id: link.devBranchId, projectId },
      select: { id: true },
    });
    return row === null;
  }
  return false;
}

/** 항목이 남아 있으면 이동할 문서 종류, 없으면 지워진 대상 */
async function toPlanningLink(
  tx: ViewTx,
  projectId: string,
  link: QaBugRow['links'][number],
): Promise<QaBugReport['links'][number]> {
  const row =
    link.documentId && link.itemKey
      ? await tx.anchor.findFirst({
          where: {
            documentId: link.documentId,
            itemKey: link.itemKey,
            deleted: false,
            document: { projectId, deletedAt: null },
          },
          select: { document: { select: { type: true } } },
        })
      : null;
  return {
    kind: QaBugLinkKind.enum.planning,
    id: link.id,
    deleted: row === null,
    label: link.label,
    documentId: link.documentId ?? '',
    itemKey: link.itemKey ?? '',
    documentKind: PlanningKind.safeParse(row?.document?.type).data ?? null,
  };
}

async function toTcLink(
  tx: ViewTx,
  projectId: string,
  link: QaBugRow['links'][number],
  tcCache?: QaTcWorkbookCache,
): Promise<QaBugReport['links'][number]> {
  const live = await liveTcLabel(tx, projectId, link, tcCache);
  return {
    kind: QaBugLinkKind.enum.tc,
    id: link.id,
    deleted: live.deleted,
    label: live.label,
    qaCaseId: link.qaCaseId ?? '',
    sheetId: link.sheetId ?? '',
    rowId: link.rowId ?? '',
    tcNumber: live.tcNumber,
    tcName: live.tcName,
  };
}

function storedLink(
  link: QaBugRow['links'][number],
  deleted: boolean,
): QaBugReport['links'][number] {
  if (link.kind === QaBugLinkKind.enum.dev_doc) {
    return {
      kind: link.kind,
      id: link.id,
      deleted,
      label: link.label,
      devDocId: link.devDocId ?? '',
    };
  }
  if (link.kind === QaBugLinkKind.enum.branch) {
    return {
      kind: link.kind,
      id: link.id,
      deleted,
      label: link.label,
      devBranchId: link.devBranchId ?? '',
    };
  }
  return {
    kind: QaBugLinkKind.enum.github_pr,
    id: link.id,
    deleted: false,
    label: link.label,
    url: link.githubUrl ?? '',
  };
}

async function toLink(
  tx: ViewTx,
  projectId: string,
  link: QaBugRow['links'][number],
  tcCache?: QaTcWorkbookCache,
): Promise<QaBugReport['links'][number]> {
  if (link.kind === QaBugLinkKind.enum.tc) {
    return toTcLink(tx, projectId, link, tcCache);
  }
  if (link.kind === QaBugLinkKind.enum.planning) {
    return toPlanningLink(tx, projectId, link);
  }
  return storedLink(link, await linkDeleted(tx, projectId, link));
}

/** 리포트 행을 화면 응답으로 바꿈 */
export async function toQaBugReport(
  tx: ViewTx,
  projectId: string,
  row: QaBugRow,
  tcCache?: QaTcWorkbookCache,
): Promise<QaBugReport> {
  const links = [];
  for (const link of row.links) {
    links.push(await toLink(tx, projectId, link, tcCache));
  }
  return {
    id: row.id,
    seq: row.seq,
    key: qaBugKey(row.seq),
    kind: row.kind,
    title: row.title,
    featureArea: row.featureArea,
    severity: row.severity,
    environment: row.environment,
    ownerPart: row.ownerPart,
    status: row.status,
    reopened: row.reopened,
    urgent: row.urgent,
    qaCaseId: row.qaCaseId,
    qaCaseKey: row.qaCaseSeq === null ? null : qaCaseKey(row.qaCaseSeq),
    deviceInfo: row.deviceInfo,
    repro: row.repro,
    reproSteps: row.reproSteps,
    expectedResult: row.expectedResult,
    actualResult: row.actualResult,
    currentUi: row.currentUi,
    expectedAfter: row.expectedAfter,
    wantedChange: row.wantedChange,
    requestReason: row.requestReason,
    keepImpact: row.keepImpact,
    symptom: row.symptom,
    impactScope: row.impactScope,
    followUp: row.followUp,
    urgentAction: row.urgentAction,
    rootAction: row.rootAction,
    links,
    attachments: row.attachments.map((item) => ({
      id: item.id,
      assetId: item.assetId,
      fileName: item.fileName,
    })),
    createdBy: { userId: row.creator.id, name: row.creator.name },
    assignee: personOf(row.assignee),
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export function personOf(
  person: { id: string; name: string } | null,
): QaBugReport['assignee'] {
  return person ? { userId: person.id, name: person.name } : null;
}
