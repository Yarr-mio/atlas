import { Prisma } from '@/infra/prisma/generated/client.ts';

/**
 * 에이전트가 한 일에 남은 토큰 id. 여기 있는 토큰을 지우면 어느 앱이 했는지 알 수 없게 된다.
 * 토큰 id를 남기는 칸을 새로 만들면 여기에도 더한다(expired-grants.test.ts가 빠진 칸을 찾는다)
 */
export const USED_GRANT_IDS = Prisma.sql`
  SELECT via_grant_id AS id FROM document_change_actor
  UNION ALL SELECT grant_id FROM document_proposal
  UNION ALL SELECT via_grant_id FROM status_update
  UNION ALL SELECT via_grant_id FROM issue_claim
  UNION ALL SELECT via_grant_id FROM comment_message
  UNION ALL SELECT via_grant_id FROM inbox_item
  UNION ALL SELECT updated_via_grant_id FROM qa_tc_workbook
  UNION ALL SELECT via_grant_id FROM qa_tc_change
  UNION ALL SELECT via_grant_id FROM qa_tc_rejected_change
  UNION ALL SELECT via_grant_id FROM qa_tc_request`;

/** before 이전에 리프레시까지 만료된 OAuth 토큰 가운데 한 일이 남지 않은 것을 모든 팀에서 지운다 */
export function deleteExpiredOAuthGrants(
  client: Pick<Prisma.TransactionClient, '$executeRaw'>,
  before: Date,
): Promise<number> {
  return client.$executeRaw`
    DELETE FROM agent_grant g
    WHERE g.grant_type = 'oauth'
      AND g.refresh_expires_at < ${before}
      AND NOT EXISTS (
        SELECT 1 FROM (${USED_GRANT_IDS}) used WHERE used.id = g.id
      )`;
}
