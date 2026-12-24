import {
  type IssueLink,
  IssueLinkKind,
  parseGitHubLink,
} from '@polaris/schema';
import type { IssueLinkExternalKind } from '@/infra/prisma/index.ts';
import type { PullRequestSummaries } from '@/modules/github/pull-request-view.ts';
import {
  TARGET_SELECT,
  type TargetRow,
  toTarget,
} from '@/modules/link-target/link-target.service.ts';
import { namesIssue } from '@/modules/issue/issue-branch-link.ts';

/** issue_link 한 행이 읽는 칸 */
export const LINK_SELECT = {
  id: true,
  externalKind: true,
  url: true,
  devDoc: { select: { id: true, title: true, deletedAt: true } },
  anchor: { select: TARGET_SELECT },
} as const;

/** issue_branch 한 행이 읽는 칸 */
export const BRANCH_LINK_SELECT = {
  devBranch: {
    select: { id: true, name: true, repository: { select: { alias: true } } },
  },
} as const;

export interface LinkRow {
  id: string;
  externalKind: IssueLinkExternalKind | null;
  url: string | null;
  devDoc: { id: string; title: string; deletedAt: Date | null } | null;
  anchor: TargetRow | null;
}

export interface BranchLinkRow {
  devBranch: {
    id: string;
    name: string;
    repository: { alias: string } | null;
  };
}

const GITHUB_KINDS: ReadonlySet<string> = new Set([
  IssueLinkKind.enum.github_pr,
  IssueLinkKind.enum.github_issue,
]);

/** GitHub URL 연결: 표시 이름 `owner/name#번호`. 읽지 못하는 URL(옛 url 종류)은 빼고 null */
function githubLink(
  { id, kind, url }: { id: string; kind: string; url: string },
  pullRequests: PullRequestSummaries,
): IssueLink | null {
  const parsed = parseGitHubLink(url);
  if (!parsed || !GITHUB_KINDS.has(kind)) {
    return null;
  }
  return {
    kind: parsed.kind,
    id,
    deleted: false,
    url: parsed.url,
    title: `${parsed.owner}/${parsed.name}#${parsed.number}`,
    number: parsed.number,
    pullRequest: pullRequests.get(parsed.url) ?? null,
  };
}

/** 행 → 연결. CHECK가 대상 하나를 보장한다 */
export function toIssueLink(
  row: LinkRow,
  pullRequests: PullRequestSummaries,
): IssueLink | null {
  if (row.devDoc) {
    return {
      kind: IssueLinkKind.enum.dev_doc,
      id: row.id,
      deleted: row.devDoc.deletedAt !== null,
      devDocId: row.devDoc.id,
      title: row.devDoc.title,
    };
  }
  const target = row.anchor && toTarget(row.anchor);
  if (target) {
    return {
      kind: IssueLinkKind.enum.planning,
      id: row.id,
      deleted: target.deleted,
      target,
    };
  }
  return row.externalKind && row.url
    ? githubLink(
        { id: row.id, kind: row.externalKind, url: row.url },
        pullRequests,
      )
    : null;
}

export function toBranchLink(
  { devBranch }: BranchLinkRow,
  issue: { projectKey: string; number: number },
): IssueLink {
  return {
    kind: IssueLinkKind.enum.branch,
    id: devBranch.id,
    deleted: false,
    name: devBranch.name,
    repository: devBranch.repository?.alias ?? null,
    auto: namesIssue(issue.projectKey, issue.number, devBranch.name),
  };
}
