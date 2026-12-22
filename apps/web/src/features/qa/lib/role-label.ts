import type { WorkspaceRole } from '@polaris/schema';

/** 팀 역할 화면 이름이며 개발 배지와 다름 */
export const QA_ROLE_LABEL: Record<WorkspaceRole, string> = {
  owner: 'Owner',
  admin: 'Admin',
  member: 'Member',
};
