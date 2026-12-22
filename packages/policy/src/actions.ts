export const ROLES = ['owner', 'admin', 'member'] as const;
export type Role = (typeof ROLES)[number];

/** 지금까지 웨이브에서 쓰는 역할 액션만. 이슈는 만들기 · 고치기 · 휴지통(옮기기 · 되살리기) 셋(W13). 승인(version.approve)은 역할이 아니라 approve.ts */
export const ACTIONS = [
  'project.create',
  'project.manage',
  'document.edit',
  'document.trash',
  'document.restore',
  'version.tag',
  'qa.create',
  'qa.edit',
  'issue.create',
  'issue.edit',
  'issue.trash',
  'version.restore',
  'trash.purge',
  'member.invite',
  'member.role',
  'workspace.settings',
  'audit.read',
  'workspace.delete',
  'workspace.transfer',
] as const;
export type Action = (typeof ACTIONS)[number];

/** 팀원이면 문서 편집 연결(저장 S-6 ①) */
const MEMBER_ACTIONS: readonly Action[] = [
  'project.create',
  'project.manage',
  'document.edit',
  'document.trash',
  'document.restore',
  'version.tag',
  'qa.create',
  'qa.edit',
  'issue.create',
  'issue.edit',
  'issue.trash',
  'version.restore',
];

const ADMIN_ACTIONS: readonly Action[] = [
  ...MEMBER_ACTIONS,
  'trash.purge',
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
