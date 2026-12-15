import type { Role } from '@polaris/policy';
import { Me, WorkspaceList } from '@polaris/schema';
import {
  type QueryClient,
  queryOptions,
  useSuspenseQuery,
} from '@tanstack/react-query';
import { ApiError, apiRequest } from '@/shared/api-client';
import { meKeys } from '@/shared/query/keys';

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

const UNAUTHORIZED = 401;

/**
 * 로그인 가드가 화면 이동마다 새로 읽고, 그 사이 바뀐 것은 SSE 무효화(workspace · membership · 재연결)와
 * 쓰기 뒤 무효화가 다시 받는다. 그래서 앱 틀이 마운트될 때 또 읽지 않는다
 */
const READ_BY_GUARD = Number.POSITIVE_INFINITY;

const meQuery = queryOptions({
  queryKey: meKeys.profile,
  queryFn: () => apiRequest('/me', Me),
  staleTime: READ_BY_GUARD,
});

const workspacesQuery = queryOptions({
  queryKey: meKeys.workspaces,
  queryFn: async (): Promise<ShellWorkspace[]> =>
    (await apiRequest('/workspaces', WorkspaceList)).items.map((item) => ({
      slug: item.slug,
      name: item.name,
      role: item.role,
    })),
  staleTime: READ_BY_GUARD,
});

/** 로그인한 사람과 그 사람의 팀을 새로 읽어 캐시에 둔다. 로그인 안 했으면 null. 프로젝트는 features/project가 읽는다 */
export async function loadShellData(
  client: QueryClient,
): Promise<ShellData | null> {
  try {
    const [me, workspaces] = await Promise.all([
      client.fetchQuery({ ...meQuery, staleTime: 0 }),
      client.fetchQuery({ ...workspacesQuery, staleTime: 0 }),
    ]);
    return { me, workspaces };
  } catch (cause) {
    if (cause instanceof ApiError && cause.status === UNAUTHORIZED) {
      return null;
    }
    throw cause;
  }
}

/** 로그인 가드 아래에서 나와 내 팀. 가드가 캐시를 채워 두므로 기다리지 않는다 */
export function useShellData(): ShellData {
  const { data: me } = useSuspenseQuery(meQuery);
  const { data: workspaces } = useSuspenseQuery(workspacesQuery);
  return { me, workspaces };
}

/** 팀 이름. 모르는 팀이면 slug */
export function useTeamName(ws: string): string {
  const { workspaces } = useShellData();
  return workspaces.find((item) => item.slug === ws)?.name ?? ws;
}
