import type { InviteLink } from '@polaris/schema';
import type { WorkspaceInvite } from '@/infra/prisma/index.ts';
import { openInviteToken } from '@/modules/workspace/invite-link-cipher.ts';
import { inviteUrl } from '@/modules/workspace/invite-token.ts';

/** F05 초대 링크 한 줄 */
export function toInviteLink(
  row: WorkspaceInvite,
  url: string | null,
): InviteLink {
  return {
    id: row.id,
    role: row.role,
    useCount: row.useCount,
    maxUses: row.maxUses,
    expiresAt: row.expiresAt.toISOString(),
    url,
  };
}

/** F05 `복사`할 주소. 암호문이 없는 옛 링크 · 키가 바뀐 링크는 null(수락은 해시로 그대로 된다) */
export function linkCopyUrl(
  key: Buffer,
  appOrigin: string,
  row: WorkspaceInvite,
): string | null {
  if (row.tokenCiphertext === null) {
    return null;
  }
  const token = openInviteToken(key, row.tokenCiphertext, row.workspaceId);
  return token === null ? null : inviteUrl(appOrigin, token);
}
