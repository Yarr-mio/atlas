import type { Role } from '@polaris/policy';
import { Me, WorkspaceList } from '@polaris/schema';
import { createContext, useContext } from 'react';
import { ApiError, apiRequest } from '@/shared/api-client';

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

const UNAUTHORIZED = 401;

/** 로그인한 사람과 그 사람의 팀. 로그인 안 했으면 null. 프로젝트 목록은 W02-06에서 채운다 */
export async function loadShellData(): Promise<ShellData | null> {
  try {
    const [me, workspaces] = await Promise.all([
      apiRequest('/me', Me),
      apiRequest('/workspaces', WorkspaceList),
    ]);
    return {
      me: { name: me.name, email: me.email },
      workspaces: workspaces.items.map((item) => ({
        slug: item.slug,
        name: item.name,
        role: item.role,
        projects: [],
      })),
    };
  } catch (cause) {
    if (cause instanceof ApiError && cause.status === UNAUTHORIZED) {
      return null;
    }
    throw cause;
  }
}

const ShellDataContext = createContext<ShellData | null>(null);

/** 로그인 가드 라우트가 읽어 둔 값을 앱 틀 아래로 내린다 */
export const ShellDataProvider = ShellDataContext.Provider;

export function useShellData(): ShellData {
  const data = useContext(ShellDataContext);
  if (!data) {
    throw new Error('useShellData는 ShellDataProvider 안에서만 쓴다.');
  }
  return data;
}
