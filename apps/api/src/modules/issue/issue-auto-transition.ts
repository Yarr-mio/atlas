import { IssueStatus, StatusUpdateKind } from '@polaris/schema';
import { lockIssues, type TenantClient } from '@/infra/prisma/index.ts';
import {
  allMerged,
  type AutoTransitionTarget,
  canAdvance,
} from '@/modules/issue/issue-auto-transition-rules.ts';
import { lastRankIn } from '@/modules/issue/issue-fields.ts';
import {
  type GitHubWork,
  type IssueProject,
  issuesOf,
  pullRequestStatesOf,
} from '@/modules/issue/issue-pull-requests.ts';

type TransitionTx = Pick<
  TenantClient,
  | 'issue'
  | 'issueLink'
  | 'issueBranch'
  | 'projectRepository'
  | 'gitHubPullRequest'
  | 'statusUpdate'
  | '$queryRaw'
>;

export interface AutoTransition {
  workspaceId: string;
  project: IssueProject;
  work: GitHubWork;
  target: AutoTransitionTarget;
  /** 진행 기록에 남기는 까닭(`PR #42 열림`) */
  summary: string;
}

interface IssueRow {
  id: string;
  number: number;
  status: IssueStatus;
}

/**
 * GitHub에서 일어난 일로 이어진 이슈를 앞으로 옮긴다(I-8). 바꾼 이슈마다 `system` 진행 기록을 남기고(누가: 없음,
 * 무엇 때문: PR 링크 · 브랜치), 점유 · 담당 · 막힘은 그대로 둔다. 이슈를 잠근 뒤 다시 읽어, PR 둘이 동시에
 * 머지돼도 나중 쪽이 앞쪽 머지를 보고 판정한다
 */
export async function applyAutoTransition(
  tx: TransitionTx,
  transition: AutoTransition,
): Promise<string[]> {
  const { workspaceId, project, work, target } = transition;
  const candidates = await issuesOf(tx, project, work);
  if (candidates.length === 0) {
    return [];
  }
  await lockIssues(tx, workspaceId, candidates);
  const issues = await tx.issue.findMany({
    where: { id: { in: candidates }, deletedAt: null },
    select: { id: true, number: true, status: true },
    orderBy: { number: 'asc' },
  });
  const moved: string[] = [];
  for (const issue of issues) {
    if (await reaches(tx, project, issue, target)) {
      await move(tx, transition, issue);
      moved.push(issue.id);
    }
  }
  return moved;
}

async function reaches(
  tx: TransitionTx,
  project: IssueProject,
  issue: IssueRow,
  target: AutoTransitionTarget,
): Promise<boolean> {
  if (!canAdvance(issue.status, target)) {
    return false;
  }
  return (
    target !== IssueStatus.enum.done ||
    allMerged(await pullRequestStatesOf(tx, project, issue))
  );
}

async function move(
  tx: TransitionTx,
  { workspaceId, project, work, target, summary }: AutoTransition,
  issue: IssueRow,
): Promise<void> {
  await tx.issue.update({
    where: { id: issue.id },
    data: {
      status: target,
      statusChangedAt: new Date(),
      rank: await lastRankIn(tx, project.id, target, issue.id),
    },
  });
  await tx.statusUpdate.create({
    data: {
      workspaceId,
      issueId: issue.id,
      actorUserId: null,
      kind: StatusUpdateKind.enum.system,
      summary,
      branch: work.branch,
      links: work.pullRequestUrl === null ? [] : [work.pullRequestUrl],
      statusFrom: issue.status,
      statusTo: target,
    },
  });
}
