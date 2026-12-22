import {
  DevDocTree,
  IssueLinkList,
  IssueList,
  LinkTargetList,
  LinkedIssueList,
  PAGE_LIMIT_MAX,
  type DevDocTree as DevDocTreeValue,
  type IssueLink,
  type IssueSummary,
  type LinkTarget,
  type LinkTargetKind,
} from '@polaris/schema';
import {
  linksMatchDocs,
  linksMatchTargets,
  uniqueIds,
} from '@/features/qa/lib/auto-assign';
import { QA_REF_KIND, type QaRefPick } from '@/features/qa/lib/create-refs';
import { apiRequest } from '@/shared/api-client';

function projectPath(ws: string, projectKey: string): string {
  return `/workspaces/${encodeURIComponent(ws)}/projects/${encodeURIComponent(projectKey)}`;
}

function issueListPath(
  ws: string,
  projectKey: string,
  cursor: string | undefined,
  branchId: string | undefined,
): string {
  const params = new URLSearchParams({
    limit: String(PAGE_LIMIT_MAX),
    sort: 'number',
  });
  if (cursor) {
    params.set('cursor', cursor);
  }
  if (branchId) {
    params.set('branch', branchId);
  }
  return `${projectPath(ws, projectKey)}/issues?${params.toString()}`;
}

async function listIssues(
  ws: string,
  projectKey: string,
  branchId?: string,
): Promise<IssueSummary[]> {
  const items: IssueSummary[] = [];
  let cursor: string | undefined;
  do {
    const page = await apiRequest(
      issueListPath(ws, projectKey, cursor, branchId),
      IssueList,
    );
    items.push(...page.items);
    cursor = page.nextCursor ?? undefined;
  } while (cursor);
  return items;
}

function assigneeIdsOf(issues: readonly IssueSummary[]): string[] {
  return uniqueIds(
    issues.flatMap((issue) => issue.assignees.map((p) => p.userId)),
  );
}

async function issueLinks(
  ws: string,
  projectKey: string,
  number: number,
): Promise<IssueLink[]> {
  const list = await apiRequest(
    `${projectPath(ws, projectKey)}/issues/${number}/links`,
    IssueLinkList,
  );
  return list.items;
}

async function linkedDocIssues(
  ws: string,
  projectKey: string,
  devDocId: string,
): Promise<number[]> {
  const list = await apiRequest(
    `${projectPath(ws, projectKey)}/dev-docs/${encodeURIComponent(devDocId)}/issues`,
    LinkedIssueList,
  );
  return list.items.map((item) => item.number);
}

function branchAssigneeIds(
  tree: DevDocTreeValue,
  picks: readonly QaRefPick[],
): string[] {
  const ids: string[] = [];
  for (const pick of picks) {
    const branchId = pick.kind === QA_REF_KIND.branch ? pick.id : pick.branchId;
    const branch = tree.branches.find((item) => item.id === branchId);
    if (branch) {
      ids.push(...branch.assignees.map((person) => person.userId));
    }
    if (pick.kind === QA_REF_KIND.doc) {
      const common = tree.common.find((item) => item.id === pick.id);
      if (common) {
        ids.push(...common.assigneeIds);
      }
    }
  }
  return ids;
}

async function branchIssueAssignees(
  ws: string,
  projectKey: string,
  picks: readonly QaRefPick[],
): Promise<string[]> {
  const ids: string[] = [];
  for (const pick of picks) {
    if (pick.kind !== QA_REF_KIND.branch) {
      continue;
    }
    ids.push(...assigneeIdsOf(await listIssues(ws, projectKey, pick.id)));
  }
  return ids;
}

async function docIssueAssignees(
  ws: string,
  projectKey: string,
  issues: readonly IssueSummary[],
  picks: readonly QaRefPick[],
): Promise<string[]> {
  const docIds = picks
    .filter((pick) => pick.kind === QA_REF_KIND.doc)
    .map((pick) => pick.id);
  if (docIds.length === 0) {
    return [];
  }
  const numbers = new Set<number>();
  for (const docId of docIds) {
    for (const number of await linkedDocIssues(ws, projectKey, docId)) {
      numbers.add(number);
    }
  }
  const matched = issues.filter((issue) => numbers.has(issue.number));
  const fromList = assigneeIdsOf(matched);
  if (fromList.length > 0 || numbers.size === 0) {
    return fromList;
  }
  return [];
}

async function planningIssueAssignees(
  ws: string,
  projectKey: string,
  issues: readonly IssueSummary[],
  targets: readonly LinkTarget[],
): Promise<string[]> {
  if (targets.length === 0) {
    return [];
  }
  const ids: string[] = [];
  for (const issue of issues) {
    const links = await issueLinks(ws, projectKey, issue.number);
    if (linksMatchTargets(links, targets)) {
      ids.push(...issue.assignees.map((person) => person.userId));
    }
  }
  return ids;
}

async function docLinkAssignees(
  ws: string,
  projectKey: string,
  issues: readonly IssueSummary[],
  picks: readonly QaRefPick[],
): Promise<string[]> {
  const docIds = new Set(
    picks
      .filter((pick) => pick.kind === QA_REF_KIND.doc)
      .map((pick) => pick.id),
  );
  if (docIds.size === 0) {
    return [];
  }
  const fromReverse = await docIssueAssignees(ws, projectKey, issues, picks);
  if (fromReverse.length > 0) {
    return fromReverse;
  }
  const ids: string[] = [];
  for (const issue of issues) {
    const links = await issueLinks(ws, projectKey, issue.number);
    if (linksMatchDocs(links, docIds)) {
      ids.push(...issue.assignees.map((person) => person.userId));
    }
  }
  return ids;
}

export const qaCreateSourceApi = {
  searchTargets: (
    ws: string,
    projectKey: string,
    q: string,
    kind: LinkTargetKind | null,
  ) => {
    const params = new URLSearchParams();
    if (kind) {
      params.set('kind', kind);
    }
    if (q.trim() !== '') {
      params.set('q', q.trim());
    }
    const query = params.toString();
    const path = `${projectPath(ws, projectKey)}/link-targets${query === '' ? '' : `?${query}`}`;
    return apiRequest(path, LinkTargetList);
  },
  tree: (ws: string, projectKey: string) =>
    apiRequest(`${projectPath(ws, projectKey)}/dev-docs/tree`, DevDocTree),
};

export interface AutoAssignInput {
  ws: string;
  projectKey: string;
  tree: DevDocTreeValue | undefined;
  picks: readonly QaRefPick[];
  targets: readonly LinkTarget[];
}

/** 고른 문서와 브랜치에서 개발 담당 id를 모음 */
export async function collectAutoAssigneeIds({
  ws,
  projectKey,
  tree,
  picks,
  targets,
}: AutoAssignInput): Promise<string[]> {
  if (picks.length === 0 && targets.length === 0) {
    return [];
  }
  const issues = await listIssues(ws, projectKey);
  const ids = [
    ...(tree ? branchAssigneeIds(tree, picks) : []),
    ...(await branchIssueAssignees(ws, projectKey, picks)),
    ...(await docLinkAssignees(ws, projectKey, issues, picks)),
    ...(await planningIssueAssignees(ws, projectKey, issues, targets)),
  ];
  return uniqueIds(ids);
}
