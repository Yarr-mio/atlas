import { AuditAction } from '@polaris/schema';
import type { OAuthAuthCode } from '@/infra/prisma/index.ts';
import {
  createOAuthGrantRow,
  revokeGrantFamily,
  type TenantTx,
} from '@/modules/oauth/oauth-token-helpers.ts';
import { AuditTarget, recordAudit } from '@/modules/workspace/audit.service.ts';

interface IssuedTokens {
  accessToken: string;
  refreshToken: string;
  resource: string;
  now: Date;
}

/** 코드 id를 연결의 refreshFamilyId로 쓴다. 그래야 코드가 다시 왔을 때 그 코드로 만든 연결을 찾는다 */
export async function issueGrantForCode(
  tx: TenantTx,
  code: OAuthAuthCode,
  tokens: IssuedTokens,
): Promise<void> {
  const created = await createOAuthGrantRow(tx, {
    workspaceId: code.workspaceId,
    userId: code.userId,
    clientName: code.clientName,
    clientId: code.clientId,
    familyId: code.id,
    scopes: code.scopes,
    projectIds: code.projectIds,
    ...tokens,
  });
  await recordAudit(tx, {
    workspaceId: code.workspaceId,
    actorUserId: code.userId,
    action: AuditAction.AgentGrantCreate,
    targetType: AuditTarget.AgentGrant,
    targetId: created.id,
    targetLabel: created.name,
  });
}

/** 이 코드로 만든 연결(그 뒤 새로 받은 토큰 포함)을 해제하고 해제한 id를 돌려준다 */
export function revokeGrantsOfCode(
  tx: TenantTx,
  code: OAuthAuthCode,
): Promise<string[]> {
  return revokeGrantFamily(tx, { id: code.id, refreshFamilyId: code.id });
}
