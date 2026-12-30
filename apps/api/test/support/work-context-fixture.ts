import { randomUUID } from 'node:crypto';
import type { TeamFixture, UserFixture } from './mcp-fixture.ts';
import type { TestDatabase } from './test-database.ts';

const HOUR_MS = 3_600_000;
/** 하위 이슈 번호는 이 값 + 상위 번호 */
const CHILD_NUMBER_BASE = 2000;

export interface WorkContextScope {
  testDb: TestDatabase;
  team: TeamFixture;
  member: UserFixture;
  projectId: string;
}

export interface IssueRow {
  id: string;
  number: number;
}

type LinkTarget =
  | { devDocId: string }
  | { anchorId: string }
  | { externalKind: 'github_pr' | 'github_issue'; url: string };

const tenantOf = ({ testDb, team }: WorkContextScope) =>
  testDb.db.tenant(team.id);

export function createBranch(
  scope: WorkContextScope,
  name: string,
  repositoryId?: string,
): Promise<{ id: string }> {
  return tenantOf(scope).devBranch.create({
    data: {
      workspaceId: scope.team.id,
      projectId: scope.projectId,
      name,
      slug: name.toLowerCase().replaceAll('/', '-'),
      repositoryId,
      createdBy: scope.member.id,
    },
    select: { id: true },
  });
}

/** `org/<name>` 레포. githubId를 주면 GitHub App으로 이은 레포가 된다 */
export function createRepository(
  scope: WorkContextScope,
  name: string,
  githubId?: number,
): Promise<{ id: string }> {
  return tenantOf(scope).projectRepository.create({
    data: {
      workspaceId: scope.team.id,
      projectId: scope.projectId,
      owner: 'org',
      name,
      alias: name,
      createdBy: scope.member.id,
      ...(githubId === undefined
        ? {}
        : {
            source: 'github_app',
            installationId: githubId,
            githubRepositoryId: githubId,
          }),
    },
    select: { id: true },
  });
}

/** 머지된 PR의 상태 행. 이슈에 이을 주소를 돌려준다 */
export async function createMergedPullRequest(
  { testDb, team }: WorkContextScope,
  repository: string,
  number: number,
): Promise<string> {
  const url = `https://github.com/org/${repository}/pull/${number}`;
  await testDb.db.tenant(team.id).gitHubPullRequest.create({
    data: {
      workspaceId: team.id,
      url,
      repository: `org/${repository}`,
      title: `PR ${number}`,
      state: 'merged',
      githubUpdatedAt: new Date(),
    },
  });
  return url;
}

export function createIssueRow(
  scope: WorkContextScope,
  number: number,
  { parentId, deleted = false }: { parentId?: string; deleted?: boolean } = {},
): Promise<IssueRow> {
  return tenantOf(scope).issue.create({
    data: {
      workspaceId: scope.team.id,
      projectId: scope.projectId,
      number,
      title: `이슈 ${number}`,
      bodyMd: `본문 ${number}`,
      rank: String(number).padStart(6, '0'),
      parentId,
      createdBy: scope.member.id,
      deletedAt: deleted ? new Date() : null,
    },
    select: { id: true, number: true },
  });
}

export async function linkBranch(
  { testDb, team }: WorkContextScope,
  branchId: string,
  issueId: string,
): Promise<void> {
  await testDb.db.tenant(team.id).issueBranch.create({
    data: { workspaceId: team.id, issueId, devBranchId: branchId },
  });
}

/** 연결을 준 순서대로 하나씩 만든다 */
export async function linkTargets(
  scope: WorkContextScope,
  issueId: string,
  targets: readonly LinkTarget[],
): Promise<void> {
  for (const target of targets) {
    await tenantOf(scope).issueLink.create({
      data: {
        workspaceId: scope.team.id,
        issueId,
        createdBy: scope.member.id,
        ...target,
      },
    });
  }
}

/** 상세가 읽는 관계를 모두 채운다: 담당 · 라벨 둘 · 점유 · 하위 이슈 · 진행과 인계 기록 */
export async function fillIssue(
  scope: WorkContextScope,
  issue: IssueRow,
): Promise<void> {
  const tenant = tenantOf(scope);
  const { id: workspaceId } = scope.team;
  const { id: userId } = scope.member;
  const base = { workspaceId, issueId: issue.id };
  await tenant.issueAssignee.create({ data: { ...base, userId } });
  await tenant.issueClaim.create({
    data: { ...base, userId, expiresAt: new Date(Date.now() + HOUR_MS) },
  });
  for (const name of ['가', '나']) {
    const { id: labelId } = await tenant.label.create({
      data: {
        workspaceId,
        projectId: scope.projectId,
        name: `${name}-${issue.number}`,
      },
    });
    await tenant.issueLabel.create({ data: { ...base, labelId } });
  }
  await createIssueRow(scope, CHILD_NUMBER_BASE + issue.number, {
    parentId: issue.id,
  });
  for (const kind of ['handoff', 'progress'] as const) {
    await tenant.statusUpdate.create({
      data: {
        ...base,
        actorUserId: userId,
        kind,
        summary: `${kind} ${issue.number}`,
      },
    });
  }
}

/** 개발 문서. branchId가 없으면 공통 문서 */
export function createDoc(
  scope: WorkContextScope,
  title: string,
  { branchId, deleted = false }: { branchId?: string; deleted?: boolean } = {},
): Promise<{ id: string }> {
  const slug = randomUUID();
  return tenantOf(scope).devDoc.create({
    data: {
      workspaceId: scope.team.id,
      projectId: scope.projectId,
      branchId,
      kind: 'markdown',
      category: branchId === undefined ? null : 'design',
      slug,
      fileName: slug,
      title,
      createdBy: scope.member.id,
      deletedAt: deleted ? new Date() : null,
    },
    select: { id: true },
  });
}

export async function createPrd({
  testDb,
  team,
  projectId,
}: WorkContextScope): Promise<string> {
  const { id } = await testDb.db.tenant(team.id).document.create({
    data: { workspaceId: team.id, projectId, type: 'prd' },
    select: { id: true },
  });
  return id;
}

/** PRD 항목(anchor) */
export function createRequirement(
  { testDb, team }: WorkContextScope,
  documentId: string,
  label: string,
  deleted = false,
): Promise<{ id: string }> {
  return testDb.db.tenant(team.id).anchor.create({
    data: {
      workspaceId: team.id,
      documentId,
      itemKey: randomUUID(),
      kind: 'requirement',
      label,
      code: 'FR-01',
      contentHash: 'hash',
      deleted,
    },
    select: { id: true },
  });
}

/** PRD 항목이 개발 문서를 가리키는 링크 */
export async function linkRequirementToDoc(
  { testDb, team }: WorkContextScope,
  requirementId: string,
  devDocId: string,
): Promise<void> {
  const tenant = testDb.db.tenant(team.id);
  const { id: targetAnchorId } = await tenant.anchor.create({
    data: {
      workspaceId: team.id,
      devDocId,
      itemKey: devDocId,
      kind: 'dev_doc',
      label: '문서',
    },
  });
  await tenant.link.create({
    data: {
      workspaceId: team.id,
      sourceAnchorId: requirementId,
      targetAnchorId,
      targetDevDocId: devDocId,
      targetLabel: '문서',
      kind: 'trace',
      origin: 'document',
      linkKey: randomUUID(),
    },
  });
}
