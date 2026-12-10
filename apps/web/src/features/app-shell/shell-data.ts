import type { Role } from '@polaris/policy';

export interface ShellWorkspace {
  slug: string;
  name: string;
  role: Role;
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
    },
    {
      slug: 'side',
      name: 'Side 팀',
      role: 'member',
    },
  ],
};

/** API가 생길 때까지 쓰는 가짜 데이터(W02-05에서 팀 API로 바꾼다). 프로젝트는 features/project가 API로 읽는다 */
export function useShellData(): ShellData {
  return FAKE_SHELL_DATA;
}

/** 팀 이름. 모르는 팀이면 slug */
export function useTeamName(ws: string): string {
  const { workspaces } = useShellData();
  return workspaces.find((item) => item.slug === ws)?.name ?? ws;
}
