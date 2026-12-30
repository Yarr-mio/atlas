import type { Prisma } from '@/infra/prisma/generated/client.ts';

/** 트랜잭션이 끝날 때까지 사용자 행을 잠가 같은 사용자의 쓰기를 차례로 세운다 */
export async function lockUser(
  tx: Pick<Prisma.TransactionClient, '$queryRaw'>,
  userId: string,
): Promise<void> {
  await tx.$queryRaw`SELECT id FROM "user" WHERE id = ${userId}::uuid FOR UPDATE`;
}

/** 트랜잭션이 끝날 때까지 댓글 대화 행을 잠가 같은 대화의 답글 · 수정 · 삭제를 차례로 세운다 */
export async function lockCommentThread(
  tx: Pick<Prisma.TransactionClient, '$queryRaw'>,
  workspaceId: string,
  threadId: string,
): Promise<void> {
  await tx.$queryRaw`SELECT id FROM comment_thread WHERE workspace_id = ${workspaceId}::uuid AND id = ${threadId}::uuid FOR UPDATE`;
}

/** QA 건 행 잠금, TC 잠금 요청과 저장의 순서 보장 */
export async function lockQaCase(
  tx: Pick<Prisma.TransactionClient, '$queryRaw'>,
  workspaceId: string,
  qaCaseId: string,
): Promise<void> {
  await tx.$queryRaw`SELECT id FROM qa_case WHERE workspace_id = ${workspaceId}::uuid AND id = ${qaCaseId}::uuid FOR UPDATE`;
}

/** 버그 리포트 행 잠금, 저장된 값을 읽어 채우는 쓰기의 순서 보장 */
export async function lockQaBugReport(
  tx: Pick<Prisma.TransactionClient, '$queryRaw'>,
  workspaceId: string,
  bugReportId: string,
): Promise<void> {
  await tx.$queryRaw`SELECT id FROM qa_bug_report WHERE workspace_id = ${workspaceId}::uuid AND id = ${bugReportId}::uuid FOR UPDATE`;
}

/** 데이터베이스 서버 시각 */
export async function databaseNow(
  tx: Pick<Prisma.TransactionClient, '$queryRaw'>,
): Promise<Date> {
  const [row] = await tx.$queryRaw<
    { now: Date }[]
  >`SELECT clock_timestamp() AS now`;
  if (!row) {
    throw new Error('데이터베이스 시각 조회 실패');
  }
  return row.now;
}

/** 트랜잭션이 끝날 때까지 문서 행을 잠가 같은 문서의 태그 달기를 차례로 세운다 */
export async function lockDocument(
  tx: Pick<Prisma.TransactionClient, '$queryRaw'>,
  workspaceId: string,
  documentId: string,
): Promise<void> {
  await tx.$queryRaw`SELECT id FROM document WHERE workspace_id = ${workspaceId}::uuid AND id = ${documentId}::uuid FOR UPDATE`;
}

/** 트랜잭션이 끝날 때까지 개발 문서 행을 잠가 같은 문서의 자유 속성 수정을 차례로 세운다 */
export async function lockDevDoc(
  tx: Pick<Prisma.TransactionClient, '$queryRaw'>,
  workspaceId: string,
  devDocId: string,
): Promise<void> {
  await tx.$queryRaw`SELECT id FROM dev_doc WHERE workspace_id = ${workspaceId}::uuid AND id = ${devDocId}::uuid FOR UPDATE`;
}

/**
 * 트랜잭션이 끝날 때까지 이슈 행들을 잠근다(id 순서라 서로 기다리다 막히지 않는다). 상위 이슈를 고치는 쓰기가
 * 관련 이슈를 함께 잠가, 동시에 고쳐도 하위의 하위가 생기지 않게 한다
 */
export async function lockIssues(
  tx: Pick<Prisma.TransactionClient, '$queryRaw'>,
  workspaceId: string,
  issueIds: readonly string[],
): Promise<void> {
  const ids = [...new Set(issueIds)].sort();
  await tx.$queryRaw`SELECT id FROM issue WHERE workspace_id = ${workspaceId}::uuid AND id = ANY(${ids}::uuid[]) ORDER BY id FOR UPDATE`;
}

/** 트랜잭션이 끝날 때까지 GitHub PR 행을 잠가 같은 PR의 웹훅 · 읽어 채우기를 차례로 세운다. 행이 없으면 아무것도 잠그지 않는다 */
export async function lockGitHubPullRequest(
  tx: Pick<Prisma.TransactionClient, '$queryRaw'>,
  workspaceId: string,
  url: string,
): Promise<void> {
  await tx.$queryRaw`SELECT url FROM github_pull_request WHERE workspace_id = ${workspaceId}::uuid AND url = ${url} FOR UPDATE`;
}
