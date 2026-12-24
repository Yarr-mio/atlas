import { AuditAction, repositoryFullName, SseOp } from '@polaris/schema';
import {
  type Prisma,
  RepositorySource,
  type TenantClient,
} from '@/infra/prisma/index.ts';
import {
  auditLogAdded,
  type Change,
  projectRepositoryChanged,
} from '@/infra/realtime/index.ts';
import type { GitHubRepository } from '@/modules/github/github-app.client.ts';
import {
  linksToRepository,
  pullRequestLinkChanges,
  type PullRequestLinks,
} from '@/modules/github/pull-request-links.ts';
import { repositoryAuditLabel } from '@/modules/project/repository.service.ts';
import { AuditTarget, recordAudit } from '@/modules/workspace/audit.service.ts';

type ConnectionTx = Pick<
  TenantClient,
  | 'projectRepository'
  | 'gitHubPullRequest'
  | 'devDocExternalLink'
  | 'issueLink'
  | 'auditLog'
>;

const ROW_SELECT = {
  id: true,
  projectId: true,
  owner: true,
  name: true,
  alias: true,
  source: true,
  installationId: true,
  githubRepositoryId: true,
  project: { select: { key: true } },
} as const;

interface RepositoryRow {
  id: string;
  projectId: string;
  owner: string;
  name: string;
  alias: string;
  source: RepositorySource;
  installationId: bigint | null;
  githubRepositoryId: bigint | null;
  project: { key: string };
}

/** 연결이 바뀐 레포 하나와 그 레포의 PR을 단 자리들 */
export interface ConnectionChange {
  projectId: string;
  repositoryId: string;
  links: PullRequestLinks;
}

export interface ConnectInput {
  workspaceId: string;
  actorUserId: string;
  installationId: bigint;
  /** GitHub가 이 사람이 접근할 수 있다고 확인해 준 레포만 */
  repositories: readonly GitHubRepository[];
}

/**
 * 팀에 등록된 같은 `owner/name` 행을 GitHub App 연결로 바꾼다(새 행은 만들지 않는다). 이미 같은 설치로 이은 행은
 * 그대로다. 새로 이은 레포의 옛 PR 상태는 끊겨 있던 동안의 이벤트를 놓쳤으므로 지우고 다시 읽는다
 */
export async function connectRepositories(
  tx: ConnectionTx,
  input: ConnectInput,
): Promise<ConnectionChange[]> {
  const { workspaceId, installationId, repositories } = input;
  const githubIds = new Map(
    repositories.map(({ fullName, id }) => [fullName, id]),
  );
  const rows = await tx.projectRepository.findMany({
    where: { deletedAt: null, project: { deletedAt: null } },
    select: ROW_SELECT,
  });
  const targets = rows.flatMap((row) => {
    const githubRepositoryId = githubIds.get(
      repositoryFullName(row.owner, row.name),
    );
    return githubRepositoryId === undefined ||
      isConnectedAs(row, installationId, githubRepositoryId)
      ? []
      : [{ row, githubRepositoryId }];
  });
  await forgetPullRequests(
    tx,
    rows,
    targets.map(({ row }) => row),
  );
  const changes: ConnectionChange[] = [];
  for (const { row, githubRepositoryId } of targets) {
    await tx.projectRepository.update({
      where: { id: row.id },
      data: {
        source: RepositorySource.github_app,
        installationId,
        githubRepositoryId,
        openPullsReadAt: null,
      },
    });
    changes.push(
      await recordChange(tx, row, {
        workspaceId,
        actorUserId: input.actorUserId,
        action: AuditAction.RepositoryAppConnect,
      }),
    );
  }
  return changes;
}

function isConnectedAs(
  row: RepositoryRow,
  installationId: bigint,
  githubRepositoryId: bigint,
): boolean {
  return (
    row.installationId === installationId &&
    row.githubRepositoryId === githubRepositoryId
  );
}

/** 팀 안에서 이번에 처음 이어지는 레포의 PR 상태를 지운다. 다른 프로젝트가 이미 이은 레포면 최신이라 둔다 */
async function forgetPullRequests(
  tx: Pick<TenantClient, 'gitHubPullRequest'>,
  rows: readonly RepositoryRow[],
  targets: readonly RepositoryRow[],
): Promise<void> {
  const current = new Set(
    rows
      .filter(({ source }) => source === RepositorySource.github_app)
      .map(({ owner, name }) => repositoryFullName(owner, name)),
  );
  const names = targets
    .map(({ owner, name }) => repositoryFullName(owner, name))
    .filter((name) => !current.has(name));
  if (names.length > 0) {
    await tx.gitHubPullRequest.deleteMany({
      where: { repository: { in: names } },
    });
  }
}

/** 웹훅이 알려 온, 연결을 끊을 레포 */
export type DisconnectFilter = Pick<
  Prisma.ProjectRepositoryWhereInput,
  'githubRepositoryId'
>;

/** 설치 해제 · 레포 제외: 수동 등록으로 되돌린다. 레포 행 · 브랜치 폴더 · 문서는 그대로다 */
export async function disconnectRepositories(
  tx: ConnectionTx,
  workspaceId: string,
  installationId: bigint,
  filter: DisconnectFilter = {},
): Promise<ConnectionChange[]> {
  const rows = await tx.projectRepository.findMany({
    where: { ...filter, installationId, deletedAt: null },
    select: ROW_SELECT,
  });
  const changes: ConnectionChange[] = [];
  for (const row of rows) {
    await tx.projectRepository.update({
      where: { id: row.id },
      data: {
        source: RepositorySource.manual,
        installationId: null,
        githubRepositoryId: null,
      },
    });
    changes.push(
      await recordChange(tx, row, {
        workspaceId,
        actorUserId: null,
        action: AuditAction.RepositoryAppDisconnect,
      }),
    );
  }
  return changes;
}

async function recordChange(
  tx: ConnectionTx,
  row: RepositoryRow,
  record: {
    workspaceId: string;
    actorUserId: string | null;
    action: AuditAction;
  },
): Promise<ConnectionChange> {
  await recordAudit(tx, {
    ...record,
    targetType: AuditTarget.Repository,
    targetId: row.id,
    targetLabel: repositoryAuditLabel(row.project.key, row),
    metadata: { projectId: row.projectId },
  });
  return {
    projectId: row.projectId,
    repositoryId: row.id,
    links: await linksToRepository(
      tx,
      row.projectId,
      repositoryFullName(row.owner, row.name),
    ),
  };
}

/** 레포 목록 · 감사 로그와, PR 상태가 생기거나 사라지는 문서 · 이슈를 다시 읽게 하는 SSE */
export function connectionEvents(
  workspaceId: string,
  changes: readonly ConnectionChange[],
): Change[] {
  if (changes.length === 0) {
    return [];
  }
  return [
    ...changes.flatMap(({ projectId, repositoryId, links }) => [
      projectRepositoryChanged(projectId, repositoryId, SseOp.enum.updated),
      ...pullRequestLinkChanges(projectId, links),
    ]),
    auditLogAdded(workspaceId),
  ];
}
