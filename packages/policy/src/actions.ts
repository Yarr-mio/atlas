export const ROLES = ['owner', 'admin', 'member'] as const;
export type Role = (typeof ROLES)[number];

/** 이 웨이브(W02)에서 쓰는 액션만. 문서 · 이슈 · 버전 액션은 해당 웨이브에서 추가한다 */
export const ACTIONS = [
  'project.create',
  'project.manage',
  'member.invite',
  'member.role',
  'workspace.settings',
  'audit.read',
  'workspace.delete',
  'workspace.transfer',
] as const;
export type Action = (typeof ACTIONS)[number];

const MEMBER_ACTIONS: readonly Action[] = ['project.create', 'project.manage'];

const ADMIN_ACTIONS: readonly Action[] = [
  ...MEMBER_ACTIONS,
  'member.invite',
  'member.role',
  'workspace.settings',
  'audit.read',
];

const OWNER_ACTIONS: readonly Action[] = [
  ...ADMIN_ACTIONS,
  'workspace.delete',
  'workspace.transfer',
];

/** 팀 역할 → 허용 액션 (테넌시 B-1 · B-3 · B-8) */
export const ROLE_ACTIONS: Readonly<Record<Role, ReadonlySet<Action>>> = {
  owner: new Set(OWNER_ACTIONS),
  admin: new Set(ADMIN_ACTIONS),
  member: new Set(MEMBER_ACTIONS),
};
