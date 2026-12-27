import { IssueStatus, repositoryFullName } from '@polaris/schema';
import { RepositorySource, type TenantClient } from '@/infra/prisma/index.ts';
import type { Change } from '@/infra/realtime/index.ts';
import { toSnapshot } from '@/modules/github/github-pull-request.ts';
import {
  linksToPullRequest,
  pullRequestLinkChanges,
  pullRequestUrl,
} from '@/modules/github/pull-request-links.ts';
import {
  type SavedPullRequest,
  savePullRequest,
} from '@/modules/github/pull-request-store.ts';
import {
  type CreateEvent,
  type PullRequestEvent,
  PullRequestMoment,
  pullRequestMoment,
} from '@/modules/github/webhook-event.ts';
import {
  applyAutoTransition,
  type AutoTransition,
} from '@/modules/issue/issue-auto-transition.ts';
import { readProjectSettings } from '@/modules/project/project-settings.ts';

/** 한 배달을 한 팀에 반영하는 트랜잭션 */
export type WebhookTx = Omit<
  TenantClient,
  '$connect' | '$disconnect' | '$extends' | '$on' | '$transaction'
>;

interface EventSource {
  installation: { id: bigint };
  repository: { id: bigint };
}

/** 이벤트가 온 레포를 GitHub App으로 이은 프로젝트들. 이름이 아니라 GitHub의 레포 id로 찾는다 */
function connectedRows(
  tx: WebhookTx,
  { installation, repository }: EventSource,
) {
  return tx.projectRepository.findMany({
    where: {
      source: RepositorySource.github_app,
      installationId: installation.id,
      githubRepositoryId: repository.id,
      deletedAt: null,
      project: { deletedAt: null },
    },
    select: {
      id: true,
      owner: true,
      name: true,
      project: { select: { id: true, key: true, settings: true } },
    },
  });
}

type ConnectedRow = Awaited<ReturnType<typeof connectedRows>>[number];

/** 프로젝트가 자동 전환을 껐으면 아무 이슈도 옮기지 않는다 */
async function advanceIssues(
  tx: WebhookTx,
  { project }: ConnectedRow,
  transition: Omit<AutoTransition, 'project'>,
): Promise<string[]> {
  return readProjectSettings(project.settings).issueAutoTransition
    ? applyAutoTransition(tx, { ...transition, project })
    : [];
}

const MOMENT_TARGET = {
  [PullRequestMoment.Opened]: IssueStatus.enum.in_review,
  [PullRequestMoment.Merged]: IssueStatus.enum.done,
} as const;
const MOMENT_LABEL: Readonly<Record<PullRequestMoment, string>> = {
  [PullRequestMoment.Opened]: '열림',
  [PullRequestMoment.Merged]: '머지됨',
};

/** PR 상태를 저장하고, 열림 · 머지면 이어진 이슈를 옮긴다 */
export async function applyPullRequest(
  tx: WebhookTx,
  workspaceId: string,
  event: PullRequestEvent,
): Promise<Change[]> {
  const snapshot = toSnapshot(event.pull_request);
  const changes: Change[] = [];
  /** 같은 레포를 이은 프로젝트가 여럿이면 저장은 한 번, 판정은 그 결과로 함께 한다 */
  const savedByUrl = new Map<string, SavedPullRequest>();
  for (const row of await connectedRows(tx, event)) {
    const repository = repositoryFullName(row.owner, row.name);
    const url = pullRequestUrl(repository, snapshot.number);
    const saved =
      savedByUrl.get(url) ??
      (await savePullRequest(tx, { workspaceId, repository, url, snapshot }));
    savedByUrl.set(url, saved);
    const moment = pullRequestMoment(event.action, saved);
    const moved =
      moment === null
        ? []
        : await advanceIssues(tx, row, {
            workspaceId,
            work: {
              repositoryId: row.id,
              branch: snapshot.headRef,
              pullRequestUrl: url,
            },
            target: MOMENT_TARGET[moment],
            summary: `PR #${snapshot.number} ${MOMENT_LABEL[moment]}`,
          });
    const links = await linksToPullRequest(tx, row.project.id, url);
    changes.push(
      ...pullRequestLinkChanges(row.project.id, {
        devDocIds: links.devDocIds,
        issueIds: [...new Set([...links.issueIds, ...moved])],
      }),
    );
  }
  return changes;
}

/** 브랜치 생성: 이어진 이슈를 진행 중으로 옮긴다 */
export async function applyBranchCreated(
  tx: WebhookTx,
  workspaceId: string,
  event: CreateEvent,
): Promise<Change[]> {
  const changes: Change[] = [];
  for (const row of await connectedRows(tx, event)) {
    const issueIds = await advanceIssues(tx, row, {
      workspaceId,
      work: { repositoryId: row.id, branch: event.ref, pullRequestUrl: null },
      target: IssueStatus.enum.in_progress,
      summary: '브랜치 생성',
    });
    changes.push(
      ...pullRequestLinkChanges(row.project.id, { devDocIds: [], issueIds }),
    );
  }
  return changes;
}
