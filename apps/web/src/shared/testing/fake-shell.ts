import type { Me, WorkspaceSummary } from '@polaris/schema';
import { HttpStatus } from '@/shared/api-client';
import {
  type ApiCall,
  type ApiReply,
  HttpMethod,
  stubApi,
} from '@/shared/testing/stub-api';

/** 로그인한 사람과 그 팀. 테스트가 고치면 다음 읽기부터 바뀐 값으로 답한다 */
export interface FakeShell {
  me: Pick<Me, 'name' | 'email'>;
  workspaces: Pick<WorkspaceSummary, 'slug' | 'name' | 'role'>[];
}

// 리뷰(2026-12-17): 따로 두던 401 상수를 shared/api-client의 HttpStatus로 바꿨다
const ME_PATH = '/me';
const WORKSPACES_PATH = '/workspaces';

/** 앱 틀(로그인 가드)이 읽는 /me · /workspaces에 답한다. null이면 로그인 안 한 사람. 다른 호출은 undefined */
export function replyShell(
  shell: FakeShell | null,
  call: ApiCall,
): ApiReply | undefined {
  const read = call.method === HttpMethod.Get;
  if (!read || (call.path !== ME_PATH && call.path !== WORKSPACES_PATH)) {
    return undefined;
  }
  if (!shell) {
    return {
      status: HttpStatus.Unauthorized,
      body: { code: 'auth.unauthenticated' },
    };
  }
  if (call.path === ME_PATH) {
    return {
      body: { id: crypto.randomUUID(), avatarUrl: null, ...shell.me },
    };
  }
  return {
    body: {
      items: shell.workspaces.map((item) => ({
        id: crypto.randomUUID(),
        ...item,
      })),
    },
  };
}

/** 앱 틀은 shell로, 나머지 호출은 handler로 답한다 */
export function stubShellApi(
  shell: FakeShell | null,
  handler: (call: ApiCall) => ApiReply | Promise<ApiReply>,
) {
  return stubApi((call) => replyShell(shell, call) ?? handler(call));
}
