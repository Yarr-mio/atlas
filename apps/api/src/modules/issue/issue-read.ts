import type { IssueDetail } from '@polaris/schema';
import {
  lastStatusUpdates,
  type LastStatusUpdateRow,
  type TenantClient,
} from '@/infra/prisma/index.ts';
import { issueNotFound } from '@/modules/issue/issue-errors.ts';
import {
  ISSUE_DETAIL_INCLUDE,
  type IssueSummaryRow,
  toIssueDetail,
} from '@/modules/issue/issue-view.ts';

type LastUpdate = IssueSummaryRow['lastUpdate'];

function toLastUpdate(row: LastStatusUpdateRow | undefined): LastUpdate {
  if (!row) {
    return null;
  }
  const { kind, summary, createdAt, viaGrantId, actorId, actorName } = row;
  return {
    kind,
    summary,
    createdAt,
    viaGrantId,
    actor:
      actorId !== null && actorName !== null
        ? { id: actorId, name: actorName }
        : null,
  };
}

/** 이슈 행마다 마지막 진행 기록을 붙인다(이슈 수와 상관없이 조회 한 번, 읽는 기록은 이슈마다 하나) */
export async function withLastUpdates<
  Row extends { id: string; workspaceId: string },
>(
  tenant: Pick<TenantClient, '$queryRaw'>,
  rows: readonly Row[],
): Promise<(Row & { lastUpdate: LastUpdate })[]> {
  const [first] = rows;
  if (!first) {
    return [];
  }
  const updates = await lastStatusUpdates(
    tenant,
    first.workspaceId,
    rows.map(({ id }) => id),
  );
  const byIssue = new Map(updates.map((update) => [update.issueId, update]));
  return rows.map((row) => ({
    ...row,
    lastUpdate: toLastUpdate(byIssue.get(row.id)),
  }));
}

/** 프로젝트 안 번호로 살아 있는 이슈 하나(없거나 휴지통이면 404) */
export async function findIssueDetail(
  tenant: Pick<TenantClient, 'issue' | '$queryRaw'>,
  projectId: string,
  number: number,
): Promise<IssueDetail> {
  const row = await tenant.issue.findFirst({
    where: { projectId, number, deletedAt: null },
    include: ISSUE_DETAIL_INCLUDE,
  });
  const [detail] = await withLastUpdates(tenant, row ? [row] : []);
  if (!detail) {
    throw issueNotFound();
  }
  return toIssueDetail(detail, new Date());
}

export async function findIssueRow(
  tenant: Pick<TenantClient, 'issue'>,
  projectId: string,
  number: number,
) {
  const row = await tenant.issue.findFirst({
    where: { projectId, number, deletedAt: null },
    select: { id: true, status: true, version: true, parentId: true },
  });
  if (!row) {
    throw issueNotFound();
  }
  return row;
}
