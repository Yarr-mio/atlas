import type { Prisma } from '@/infra/prisma/generated/client.ts';
import type { StatusUpdateKind } from '@/infra/prisma/generated/enums.ts';

export interface LastStatusUpdateRow {
  issueId: string;
  kind: StatusUpdateKind;
  summary: string;
  viaGrantId: string | null;
  createdAt: Date;
  actorId: string | null;
  actorName: string | null;
}

/**
 * 이슈마다 마지막 진행 기록 하나(같은 시각이면 나중 id). 기록이 없는 이슈는 빠진다.
 * Prisma의 관계 take는 여러 이슈를 한 번에 읽을 때 기록을 모두 가져와 메모리에서 자르므로, 이슈마다
 * (issue_id, created_at DESC) 인덱스에서 한 줄만 읽는다.
 * 원시 SQL이라 테넌트 범위 클라이언트를 거치지 않으므로 workspace_id 조건을 직접 건다. 조건은 issue에만 건다:
 * status_update에도 걸면 Postgres가 workspace_id 인덱스를 골라 팀의 기록을 모두 훑을 수 있다(팀은 복합 외래 키가 맞춘다)
 */
export async function lastStatusUpdates(
  client: Pick<Prisma.TransactionClient, '$queryRaw'>,
  workspaceId: string,
  issueIds: readonly string[],
): Promise<LastStatusUpdateRow[]> {
  if (issueIds.length === 0) {
    return [];
  }
  return client.$queryRaw<LastStatusUpdateRow[]>`
    SELECT
      last.issue_id::text AS "issueId",
      last.kind::text AS kind,
      last.summary,
      last.via_grant_id::text AS "viaGrantId",
      last.created_at AS "createdAt",
      actor.id::text AS "actorId",
      actor.name AS "actorName"
    FROM issue i
    CROSS JOIN LATERAL (
      SELECT s.issue_id, s.kind, s.summary, s.via_grant_id, s.created_at, s.actor_user_id
      FROM status_update s
      WHERE s.issue_id = i.id
      ORDER BY s.created_at DESC, s.id DESC
      LIMIT 1
    ) last
    LEFT JOIN "user" actor ON actor.id = last.actor_user_id
    WHERE i.workspace_id = ${workspaceId}::uuid AND i.id = ANY(${[...issueIds]}::uuid[])`;
}
