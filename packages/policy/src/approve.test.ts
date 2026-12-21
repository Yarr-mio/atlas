import { describe, expect, it } from 'vitest';
import { canApprove } from './approve.ts';

const WORKSPACE = 'ws-a';
const APPROVER = 'user-e';
const OTHER = 'user-b';
const SCOPE = { workspaceId: WORKSPACE, approverIds: [APPROVER] };

describe('canApprove (version.approve)', () => {
  it('승인자 목록에 있으면 허용한다', () => {
    expect(
      canApprove({ workspaceId: WORKSPACE, userId: APPROVER }, SCOPE),
    ).toBe(true);
  });

  it('목록에 없으면 역할과 무관하게 거부한다', () => {
    expect(canApprove({ workspaceId: WORKSPACE, userId: OTHER }, SCOPE)).toBe(
      false,
    );
  });

  it('다른 팀의 승인자 목록은 거부한다', () => {
    expect(canApprove({ workspaceId: 'ws-b', userId: APPROVER }, SCOPE)).toBe(
      false,
    );
  });
});
