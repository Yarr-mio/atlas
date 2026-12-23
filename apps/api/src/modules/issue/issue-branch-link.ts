import { ISSUE_NUMBER_MAX, issueKey } from '@polaris/schema';
import type { TenantClient } from '@/infra/prisma/index.ts';

const INSENSITIVE = 'insensitive' as const;

type AutoLinkTx = Pick<TenantClient, 'issue' | 'devBranch' | 'issueBranch'>;

function keyPattern(projectKey: string): RegExp {
  return new RegExp(
    `(?<![A-Za-z0-9])${projectKey}-([1-9][0-9]*)(?![0-9])`,
    'gi',
  );
}

/** 브랜치 이름 속 이 프로젝트 이슈 번호들(`feat/ATLAS-21-chat` → [21]). 대소문자는 가리지 않고, 상한을 넘는 번호는 뺀다 */
export function issueNumbersIn(projectKey: string, name: string): number[] {
  const numbers = [...name.matchAll(keyPattern(projectKey))].map(([, n]) =>
    Number(n),
  );
  return [...new Set(numbers)].filter((n) => n <= ISSUE_NUMBER_MAX);
}

/** 이름에 이 이슈의 키가 있다 = 자동 연결(I-6) */
export function namesIssue(
  projectKey: string,
  number: number,
  name: string,
): boolean {
  return issueNumbersIn(projectKey, name).includes(number);
}

interface BranchAutoLink {
  workspaceId: string;
  projectId: string;
  projectKey: string;
  branchId: string;
  name: string;
}

/** 새 브랜치 폴더: 이름에 키가 든 살아 있는 이슈에 잇는다(레포마다 폴더가 따로라 두 레포면 둘 다) */
export async function linkBranchToIssues(
  tx: AutoLinkTx,
  { workspaceId, projectId, projectKey, branchId, name }: BranchAutoLink,
): Promise<void> {
  const numbers = issueNumbersIn(projectKey, name);
  if (numbers.length === 0) {
    return;
  }
  const issues = await tx.issue.findMany({
    where: { projectId, number: { in: numbers }, deletedAt: null },
    select: { id: true },
  });
  await tx.issueBranch.createMany({
    data: issues.map(({ id }) => ({
      workspaceId,
      issueId: id,
      devBranchId: branchId,
    })),
    skipDuplicates: true,
  });
}

interface IssueAutoLink {
  workspaceId: string;
  projectId: string;
  projectKey: string;
  issueId: string;
  number: number;
}

/** 새 이슈: 이름에 그 키가 든 브랜치 폴더(모든 레포)에 잇는다 */
export async function linkIssueToBranches(
  tx: AutoLinkTx,
  { workspaceId, projectId, projectKey, issueId, number }: IssueAutoLink,
): Promise<void> {
  const candidates = await tx.devBranch.findMany({
    where: {
      projectId,
      name: { contains: issueKey(projectKey, number), mode: INSENSITIVE },
    },
    select: { id: true, name: true },
  });
  await tx.issueBranch.createMany({
    data: candidates
      .filter(({ name }) => namesIssue(projectKey, number, name))
      .map(({ id }) => ({ workspaceId, issueId, devBranchId: id })),
    skipDuplicates: true,
  });
}
