import { SseEntity, type SseOp } from '@polaris/schema';
// 리뷰(2026-12-17): 지역 notFound · 그대로 쓰던 404 AppError를 common/errors의 notFoundError로 바꿨다
import { AppError, notFoundError } from '@/common/errors/app-error.ts';
import type { TenantClient, WorkspaceInvite } from '@/infra/prisma/index.ts';
import { auditLogAdded, type Change } from '@/infra/realtime/index.ts';

export type InviteClient = Pick<TenantClient, 'workspaceInvite' | 'auditLog'>;

export const INVITE_TARGET = 'invite';

export function inviteNotFound(): AppError {
  return notFoundError('대기 중인 초대를 찾을 수 없습니다.');
}

/** 수락 · 취소 전 초대 */
export async function pendingInvite(
  tx: InviteClient,
  inviteId: string,
): Promise<WorkspaceInvite> {
  const invite = await tx.workspaceInvite.findFirst({
    where: { id: inviteId, revokedAt: null, acceptedBy: null },
  });
  if (!invite) {
    throw inviteNotFound();
  }
  return invite;
}

/** 초대 쓰기는 늘 감사 로그 한 줄을 함께 남긴다 */
export function inviteChanges(
  workspaceId: string,
  inviteId: string,
  op: SseOp,
): Change[] {
  return [
    { entity: SseEntity.enum.invite, op, id: inviteId },
    auditLogAdded(workspaceId),
  ];
}
