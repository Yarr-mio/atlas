import type { Role } from '@polaris/policy';

export interface ShellProject {
  key: string;
  name: string;
}

export interface ShellWorkspace {
  slug: string;
  name: string;
  role: Role;
  projects: ShellProject[];
}

export interface ShellMe {
  name: string;
  email: string;
}

export interface ShellData {
  me: ShellMe;
  workspaces: ShellWorkspace[];
}

const FAKE_SHELL_DATA: ShellData = {
  me: { name: '민석', email: 'minseok@example.com' },
  workspaces: [
    {
      slug: 'polaris',
      name: 'Polaris 팀',
      role: 'owner',
      projects: [
        { key: 'ATLAS', name: 'Polaris Atlas' },
        { key: 'MIO', name: 'mio app' },
        { key: 'WEB', name: '랜딩 사이트' },
      ],
    },
    {
      slug: 'side',
      name: 'Side 팀',
      role: 'member',
      projects: [{ key: 'TOY', name: '토이 프로젝트' }],
    },
  ],
};

/** API가 생길 때까지 쓰는 가짜 데이터(W02-05 · 06에서 Query 훅으로 바꾼다) */
export function useShellData(): ShellData {
  return FAKE_SHELL_DATA;
}
