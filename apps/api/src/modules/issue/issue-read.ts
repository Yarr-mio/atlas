import type { IssueDetail } from '@polaris/schema';
import type { TenantClient } from '@/infra/prisma/index.ts';
import { issueNotFound } from '@/modules/issue/issue-errors.ts';
import {
  ISSUE_DETAIL_INCLUDE,
  toIssueDetail,
} from '@/modules/issue/issue-view.ts';

/** 프로젝트 안 번호로 살아 있는 이슈 하나(없거나 휴지통이면 404) */
export async function findIssueDetail(
  tenant: Pick<TenantClient, 'issue'>,
  projectId: string,
  number: number,
): Promise<IssueDetail> {
  const row = await tenant.issue.findFirst({
    where: { projectId, number, deletedAt: null },
    include: ISSUE_DETAIL_INCLUDE,
  });
  if (!row) {
    throw issueNotFound();
  }
  return toIssueDetail(row, new Date());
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
