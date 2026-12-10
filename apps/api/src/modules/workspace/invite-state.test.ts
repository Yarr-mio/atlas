import { describe, expect, it } from 'vitest';
import { InviteKind } from '@/infra/prisma/index.ts';
import {
  type InviteFacts,
  InviteState,
  inviteStateOf,
  matchesInviteEmail,
} from '@/modules/workspace/invite-state.ts';

const NOW = new Date('2026-12-10T00:00:00Z');
const LATER = new Date('2026-12-17T00:00:00Z');
const EARLIER = new Date('2026-12-01T00:00:00Z');

function invite(overrides: Partial<InviteFacts> = {}): InviteFacts {
  return {
    kind: InviteKind.email,
    expiresAt: LATER,
    revokedAt: null,
    acceptedBy: null,
    maxUses: null,
    useCount: 0,
    ...overrides,
  };
}

describe('inviteStateOf', () => {
  it('기한 안의 이메일 초대는 열려 있다', () => {
    expect(inviteStateOf(invite(), NOW)).toBe(InviteState.Open);
  });

  it('기한이 지나면 만료', () => {
    expect(inviteStateOf(invite({ expiresAt: EARLIER }), NOW)).toBe(
      InviteState.Expired,
    );
  });

  it('끈 초대 · 수락한 이메일 초대는 닫힘', () => {
    expect(inviteStateOf(invite({ revokedAt: EARLIER }), NOW)).toBe(
      InviteState.Closed,
    );
    expect(inviteStateOf(invite({ acceptedBy: 'u1' }), NOW)).toBe(
      InviteState.Closed,
    );
  });

  it('링크는 최대 사용 횟수까지만', () => {
    const link = { kind: InviteKind.link, maxUses: 2 };
    expect(inviteStateOf(invite({ ...link, useCount: 1 }), NOW)).toBe(
      InviteState.Open,
    );
    expect(inviteStateOf(invite({ ...link, useCount: 2 }), NOW)).toBe(
      InviteState.Closed,
    );
    expect(
      inviteStateOf(invite({ kind: InviteKind.link, useCount: 99 }), NOW),
    ).toBe(InviteState.Open);
  });
});

describe('matchesInviteEmail (AC-5)', () => {
  it('인증된 이메일 중 하나와 대소문자 없이 같으면 일치', () => {
    expect(
      matchesInviteEmail('Jieun@Example.com', ['a@b.c', 'jieun@example.com']),
    ).toBe(true);
    expect(
      matchesInviteEmail('jieun@example.com', ['jieun.dev@gmail.com']),
    ).toBe(false);
  });
});
