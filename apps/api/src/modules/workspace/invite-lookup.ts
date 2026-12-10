import type { Database, WorkspaceInvite } from '@/infra/prisma/index.ts';
import { hashInviteToken } from '@/modules/workspace/invite-token.ts';

export interface FoundInvite {
  workspaceId: string;
  invite: WorkspaceInvite;
}

/**
 * 토큰 → 초대. 토큰만으로는 팀을 모르므로 전역 workspace에서 팀 id만 찾고, 초대 행은 그 팀 범위로 읽는다.
 * 로그인 판정(hasInvite)과 초대 수락이 함께 쓴다.
 */
export async function findInviteByToken(
  db: Database,
  token: string,
): Promise<FoundInvite | null> {
  const tokenHash = hashInviteToken(token);
  const workspace = await db.global.workspace.findFirst({
    where: { invites: { some: { tokenHash } } },
    select: { id: true },
  });
  if (!workspace) {
    return null;
  }
  const invite = await db
    .tenant(workspace.id)
    .workspaceInvite.findFirst({ where: { tokenHash } });
  return invite ? { workspaceId: workspace.id, invite } : null;
}
