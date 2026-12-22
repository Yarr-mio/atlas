import { describe, expect, it } from 'vitest';
import { type Action, ACTIONS, type Role, ROLES } from './actions.ts';
import { can } from './can.ts';

const WORKSPACE = 'ws-a';
const OTHER_WORKSPACE = 'ws-b';

/** 테넌시 설계 "역할" 표 */
const EXPECTED: Record<Action, readonly Role[]> = {
  'project.create': ['owner', 'admin', 'member'],
  'project.manage': ['owner', 'admin', 'member'],
  'document.edit': ['owner', 'admin', 'member'],
  'document.trash': ['owner', 'admin', 'member'],
  'document.restore': ['owner', 'admin', 'member'],
  'version.tag': ['owner', 'admin', 'member'],
  'qa.create': ['owner', 'admin', 'member'],
  'qa.edit': ['owner', 'admin', 'member'],
  'issue.create': ['owner', 'admin', 'member'],
  'issue.edit': ['owner', 'admin', 'member'],
  'issue.trash': ['owner', 'admin', 'member'],
  'version.restore': ['owner', 'admin', 'member'],
  'trash.purge': ['owner', 'admin'],
  'member.invite': ['owner', 'admin'],
  'member.role': ['owner', 'admin'],
  'workspace.settings': ['owner', 'admin'],
  'audit.read': ['owner', 'admin'],
  'workspace.delete': ['owner'],
  'workspace.transfer': ['owner'],
};

const MATRIX = ROLES.flatMap((role) =>
  ACTIONS.map((action) => ({
    role,
    action,
    allowed: EXPECTED[action].includes(role),
  })),
);

describe('can', () => {
  it.each(MATRIX)('$role · $action → $allowed', ({ role, action, allowed }) => {
    const actor = { workspaceId: WORKSPACE, role };
    expect(can(actor, action, { workspaceId: WORKSPACE })).toBe(allowed);
  });

  it.each(ROLES)('%s도 다른 워크스페이스 자원은 거부한다', (role) => {
    const actor = { workspaceId: WORKSPACE, role };
    for (const action of ACTIONS) {
      expect(can(actor, action, { workspaceId: OTHER_WORKSPACE })).toBe(false);
    }
  });
});
