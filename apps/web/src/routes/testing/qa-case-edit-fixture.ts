import type { LinkTarget, Member } from '@polaris/schema';

export const HANEUL: Member = {
  userId: '0193f6b0-0000-7000-8000-000000000001',
  name: '하늘',
  email: 'haneul@example.com',
  avatarUrl: null,
  role: 'member',
};
export const SEOYEON: Member = {
  userId: '0193f6b0-0000-7000-8000-000000000002',
  name: '서연',
  email: 'seoyeon@example.com',
  avatarUrl: null,
  role: 'admin',
};
export const LOGIN_TARGET: LinkTarget = {
  documentId: '0193f6b0-0000-7000-8000-0000000000d1',
  itemKey: '0193f6b0-0000-7000-8000-0000000000d2',
  documentKind: 'prd',
  kind: 'requirement',
  label: '로그인',
  code: 'FR-01',
  deleted: false,
};
/** 서연이 담당인 feat/login 브랜치 하나 */
export const TREE = {
  common: [],
  repositories: [],
  branches: [
    {
      id: '0193f6b0-0000-7000-8000-0000000000c1',
      name: 'feat/login',
      slug: 'feat-login',
      status: 'active',
      repository: null,
      assignees: [{ userId: SEOYEON.userId, name: SEOYEON.name }],
      createdAt: '2026-12-10T00:00:00.000Z',
      docs: [],
    },
  ],
};
