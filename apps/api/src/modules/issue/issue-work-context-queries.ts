import { StatusUpdateKind, type StatusUpdateItem } from '@polaris/schema';
import type { TenantClient } from '@/infra/prisma/index.ts';
import { readLinkTitles } from '@/modules/issue/status-update-links.ts';
import {
  STATUS_UPDATE_SELECT,
  toStatusUpdateItem,
} from '@/modules/issue/status-update-view.ts';

const RECENT_UPDATES_LIMIT = 5;

const PLANNING_ANCHOR_SELECT = {
  id: true,
  documentId: true,
  itemKey: true,
  kind: true,
  label: true,
  code: true,
  document: { select: { type: true } },
} as const;

export interface WorkContextBranchDoc {
  devDocId: string;
  projectKey: string;
  title: string;
  fileName: string;
  category: string | null;
  kind: string;
}

export interface ProjectLite {
  id: string;
  key: string;
  name: string;
}

export interface MatchedIssueRef {
  id: string;
  number: number;
  project: ProjectLite;
}

export function collectBranchRefs(
  branches: {
    issues: { issue: { id: string; number: number; projectId: string } }[];
  }[],
  byProjectId: ReadonlyMap<string, ProjectLite>,
): MatchedIssueRef[] {
  const seen = new Map<string, MatchedIssueRef>();
  for (const branch of branches) {
    for (const { issue } of branch.issues) {
      const project = byProjectId.get(issue.projectId);
      if (project) {
        seen.set(issue.id, { id: issue.id, number: issue.number, project });
      }
    }
  }
  return [...seen.values()];
}

export interface WorkContextPlanningItem {
  anchorId: string;
  documentId: string | null;
  documentType: string | null;
  itemKey: string;
  kind: string;
  label: string;
  code: string | null;
}

interface AnchorRowLite {
  id: string;
  documentId: string | null;
  itemKey: string;
  kind: string;
  label: string;
  code: string | null;
  document: { type: string } | null;
}

export function dedupePlanningItems(
  items: readonly WorkContextPlanningItem[],
): WorkContextPlanningItem[] {
  return [...new Map(items.map((item) => [item.anchorId, item])).values()];
}

function toPlanningItem(anchor: AnchorRowLite): WorkContextPlanningItem {
  return {
    anchorId: anchor.id,
    documentId: anchor.documentId,
    documentType: anchor.document?.type ?? null,
    itemKey: anchor.itemKey,
    kind: anchor.kind,
    label: anchor.label,
    code: anchor.code,
  };
}

export async function loadWorkContextUpdates(
  tenant: TenantClient,
  issueIds: readonly string[],
): Promise<{
  lastHandoff: StatusUpdateItem | null;
  recentUpdates: StatusUpdateItem[];
}> {
  if (issueIds.length === 0) {
    return { lastHandoff: null, recentUpdates: [] };
  }
  const [recentRows, handoffRow] = await Promise.all([
    tenant.statusUpdate.findMany({
      where: { issueId: { in: [...issueIds] } },
      orderBy: { createdAt: 'desc' },
      take: RECENT_UPDATES_LIMIT,
      select: STATUS_UPDATE_SELECT,
    }),
    tenant.statusUpdate.findFirst({
      where: {
        issueId: { in: [...issueIds] },
        kind: StatusUpdateKind.enum.handoff,
      },
      orderBy: { createdAt: 'desc' },
      select: STATUS_UPDATE_SELECT,
    }),
  ]);
  const rows = handoffRow ? [...recentRows, handoffRow] : recentRows;
  const titles = await readLinkTitles(tenant, rows);
  return {
    recentUpdates: recentRows.map((row) => toStatusUpdateItem(row, titles)),
    lastHandoff: handoffRow ? toStatusUpdateItem(handoffRow, titles) : null,
  };
}

export async function loadWorkContextBranchDocs(
  tenant: TenantClient,
  branchIds: readonly string[],
): Promise<WorkContextBranchDoc[]> {
  if (branchIds.length === 0) {
    return [];
  }
  const docs = await tenant.devDoc.findMany({
    where: { branchId: { in: [...branchIds] }, deletedAt: null },
    orderBy: { fileName: 'asc' },
    select: {
      id: true,
      title: true,
      fileName: true,
      category: true,
      kind: true,
      project: { select: { key: true } },
    },
  });
  return docs.map((doc) => ({
    devDocId: doc.id,
    projectKey: doc.project.key,
    title: doc.title,
    fileName: doc.fileName,
    category: doc.category,
    kind: doc.kind,
  }));
}

export async function loadWorkContextPlanningItems(
  tenant: TenantClient,
  issueIds: readonly string[],
  devDocIds: readonly string[],
): Promise<WorkContextPlanningItem[]> {
  const [fromIssues, fromDocs] = await Promise.all([
    issueIds.length === 0
      ? []
      : tenant.issueLink.findMany({
          where: { issueId: { in: [...issueIds] }, anchorId: { not: null } },
          select: { anchor: { select: PLANNING_ANCHOR_SELECT } },
        }),
    devDocIds.length === 0
      ? []
      : tenant.link.findMany({
          where: {
            target: { devDocId: { in: [...devDocIds] } },
            source: { document: { deletedAt: null } },
          },
          select: { source: { select: PLANNING_ANCHOR_SELECT } },
        }),
  ]);
  return dedupePlanningItems([
    ...fromIssues.flatMap((row) =>
      row.anchor ? [toPlanningItem(row.anchor)] : [],
    ),
    ...fromDocs.map((row) => toPlanningItem(row.source)),
  ]);
}
