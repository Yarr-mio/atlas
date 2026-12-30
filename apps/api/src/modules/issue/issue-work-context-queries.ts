import { StatusUpdateKind, type StatusUpdateItem } from '@polaris/schema';
import type { TenantClient } from '@/infra/prisma/index.ts';
import { readLinkTitles } from '@/modules/issue/status-update-links.ts';
import {
  STATUS_UPDATE_SELECT,
  toStatusUpdateItem,
} from '@/modules/issue/status-update-view.ts';

const RECENT_UPDATES_LIMIT = 5;

/** 기록한 사람은 id만 읽고 이름은 readPeople로 한 번에 붙인다 */
const UPDATE_ROW_SELECT = {
  ...STATUS_UPDATE_SELECT,
  actor: false,
  actorUserId: true,
} as const;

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

/** 사람 id → 이름 */
export type People = ReadonlyMap<string, { id: string; name: string }>;

/** 여러 행이 가리키는 사람을 한 번에 읽는다. user는 전역 테이블이라 이 팀 행에서 얻은 id만 넘긴다 */
export async function readPeople(
  tenant: Pick<TenantClient, 'user'>,
  userIds: readonly string[],
): Promise<People> {
  const ids = [...new Set(userIds)];
  if (ids.length === 0) {
    return new Map();
  }
  const users = await tenant.user.findMany({
    where: { id: { in: ids } },
    select: { id: true, name: true },
  });
  return new Map(users.map((user) => [user.id, user]));
}

/** 외래 키가 사람 행을 보장한다 */
export function personOf(people: People, userId: string) {
  const person = people.get(userId);
  if (!person) {
    throw new Error(`사용자 행 없음: ${userId}`);
  }
  return person;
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

export function toPlanningItem(anchor: AnchorRowLite): WorkContextPlanningItem {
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
      select: UPDATE_ROW_SELECT,
    }),
    tenant.statusUpdate.findFirst({
      where: {
        issueId: { in: [...issueIds] },
        kind: StatusUpdateKind.enum.handoff,
      },
      orderBy: { createdAt: 'desc' },
      select: UPDATE_ROW_SELECT,
    }),
  ]);
  const rows = handoffRow ? [...recentRows, handoffRow] : recentRows;
  const [titles, people] = await Promise.all([
    readLinkTitles(tenant, rows),
    readPeople(
      tenant,
      rows.flatMap(({ actorUserId }) => actorUserId ?? []),
    ),
  ]);
  const toItem = ({ actorUserId, ...row }: (typeof rows)[number]) =>
    toStatusUpdateItem(
      {
        ...row,
        actor: actorUserId === null ? null : personOf(people, actorUserId),
      },
      titles,
    );
  return {
    recentUpdates: recentRows.map(toItem),
    lastHandoff: handoffRow ? toItem(handoffRow) : null,
  };
}

/** 브랜치 폴더의 살아 있는 문서. projects는 토큰 범위를 확인한 프로젝트 */
export async function loadWorkContextBranchDocs(
  tenant: TenantClient,
  projects: readonly ProjectLite[],
  branchIds: readonly string[],
): Promise<WorkContextBranchDoc[]> {
  if (branchIds.length === 0) {
    return [];
  }
  const docs = await tenant.devDoc.findMany({
    where: {
      branchId: { in: [...branchIds] },
      projectId: { in: projects.map(({ id }) => id) },
      deletedAt: null,
    },
    orderBy: { fileName: 'asc' },
    select: {
      id: true,
      projectId: true,
      title: true,
      fileName: true,
      category: true,
      kind: true,
    },
  });
  const keys = new Map(projects.map(({ id, key }) => [id, key]));
  return docs.flatMap(({ id, projectId, ...doc }) => {
    const projectKey = keys.get(projectId);
    return projectKey ? [{ devDocId: id, projectKey, ...doc }] : [];
  });
}

/** 개발 문서를 가리키는 기획 항목 */
export async function loadDocPlanningItems(
  tenant: TenantClient,
  devDocIds: readonly string[],
): Promise<WorkContextPlanningItem[]> {
  if (devDocIds.length === 0) {
    return [];
  }
  const rows = await tenant.link.findMany({
    where: {
      target: { devDocId: { in: [...devDocIds] } },
      source: { document: { deletedAt: null } },
    },
    select: { source: { select: PLANNING_ANCHOR_SELECT } },
  });
  return rows.map(({ source }) => toPlanningItem(source));
}
