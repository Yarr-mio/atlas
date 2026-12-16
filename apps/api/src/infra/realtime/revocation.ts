/** 연결을 연 사람: 어느 팀에 어느 세션으로 붙었나 */
export interface ConnectionOwner {
  workspaceId: string;
  userId: string;
  sessionId: string;
}

export const RevocationKind = {
  Membership: 'membership',
  Session: 'session',
  OtherSessions: 'other_sessions',
} as const;

/** 권한이 사라져 열린 협업 · SSE 연결을 닫아야 하는 일 */
export type Revocation =
  | {
      kind: typeof RevocationKind.Membership;
      workspaceId: string;
      userId: string;
    }
  | { kind: typeof RevocationKind.Session; sessionId: string }
  | {
      kind: typeof RevocationKind.OtherSessions;
      userId: string;
      keepSessionId: string;
    };

export function revokes(
  revocation: Revocation,
  owner: ConnectionOwner,
): boolean {
  switch (revocation.kind) {
    case RevocationKind.Membership:
      return (
        owner.workspaceId === revocation.workspaceId &&
        owner.userId === revocation.userId
      );
    case RevocationKind.Session:
      return owner.sessionId === revocation.sessionId;
    case RevocationKind.OtherSessions:
      return (
        owner.userId === revocation.userId &&
        owner.sessionId !== revocation.keepSessionId
      );
  }
}
