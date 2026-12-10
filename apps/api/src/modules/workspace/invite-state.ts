import { InviteKind } from '@/infra/prisma/index.ts';

export interface InviteFacts {
  kind: InviteKind;
  expiresAt: Date;
  revokedAt: Date | null;
  acceptedBy: string | null;
  maxUses: number | null;
  useCount: number;
}

export const InviteState = {
  Open: 'open',
  Expired: 'expired',
  Closed: 'closed',
} as const;
export type InviteState = (typeof InviteState)[keyof typeof InviteState];

/** 끈 초대 · 수락한 이메일 초대 · 횟수를 다 쓴 링크는 닫힘, 기한이 지나면 만료 (AC-6 · AC-7) */
export function inviteStateOf(invite: InviteFacts, now: Date): InviteState {
  const usedUp =
    invite.kind === InviteKind.email
      ? invite.acceptedBy !== null
      : invite.maxUses !== null && invite.useCount >= invite.maxUses;
  if (invite.revokedAt !== null || usedUp) {
    return InviteState.Closed;
  }
  return invite.expiresAt <= now ? InviteState.Expired : InviteState.Open;
}

/** 연결된 수단의 인증된 이메일 중 하나가 초대 이메일과 같아야 한다 (AC-5, 대소문자 무시) */
export function matchesInviteEmail(
  inviteEmail: string,
  verifiedEmails: readonly string[],
): boolean {
  const target = inviteEmail.toLowerCase();
  return verifiedEmails.some((email) => email.toLowerCase() === target);
}
