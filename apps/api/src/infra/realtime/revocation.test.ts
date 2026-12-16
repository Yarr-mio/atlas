import { describe, expect, it } from 'vitest';
import {
  type ConnectionOwner,
  RevocationKind,
  revokes,
} from '@/infra/realtime/revocation.ts';

const OWNER: ConnectionOwner = {
  workspaceId: 'w1',
  userId: 'u1',
  sessionId: 's1',
};

describe('revokes', () => {
  it('멤버십은 같은 팀 · 같은 사람의 연결만 닫는다', () => {
    const revocation = {
      kind: RevocationKind.Membership,
      workspaceId: 'w1',
      userId: 'u1',
    };
    expect(revokes(revocation, OWNER)).toBe(true);
    expect(revokes(revocation, { ...OWNER, workspaceId: 'w2' })).toBe(false);
    expect(revokes(revocation, { ...OWNER, userId: 'u2' })).toBe(false);
  });

  it('세션은 그 세션으로 연 연결만 닫는다(팀은 가리지 않는다)', () => {
    const revocation = { kind: RevocationKind.Session, sessionId: 's1' };
    expect(revokes(revocation, { ...OWNER, workspaceId: 'w2' })).toBe(true);
    expect(revokes(revocation, { ...OWNER, sessionId: 's2' })).toBe(false);
  });

  it('다른 기기 끊기는 남길 세션을 빼고 그 사람의 연결을 닫는다', () => {
    const revocation = {
      kind: RevocationKind.OtherSessions,
      userId: 'u1',
      keepSessionId: 's1',
    };
    expect(revokes(revocation, OWNER)).toBe(false);
    expect(revokes(revocation, { ...OWNER, sessionId: 's2' })).toBe(true);
    expect(
      revokes(revocation, { ...OWNER, userId: 'u2', sessionId: 's2' }),
    ).toBe(false);
  });
});
