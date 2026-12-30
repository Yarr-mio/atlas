import { randomUUID } from 'node:crypto';
import type { AgentScope } from '@polaris/schema';
import { vi } from 'vitest';
import type { McpPrincipal } from '@/mcp/core/mcp-principal.ts';
import type { McpToolGuard } from '@/mcp/core/mcp-tool-guard.ts';

export const STUB_USER_ID = randomUUID();
export const STUB_PROJECT = { ws: 'polaris', projectKey: 'ATLAS' };

/** 단위 테스트용 MCP 요청 주체 */
export function stubPrincipal(...scopes: AgentScope[]): McpPrincipal {
  return {
    actor: {
      workspaceId: 'ws-1',
      slug: STUB_PROJECT.ws,
      name: 'Polaris',
      userId: STUB_USER_ID,
      role: 'member',
    },
    userName: '테스터',
    userEmail: 'test@example.com',
    grantId: 'grant-1',
    connectionId: 'grant-1',
    grantType: 'pat',
    clientName: 'PAT',
    scopes: new Set(scopes),
    projectIds: new Set(),
  };
}

/** 모든 검사를 통과시키는 도구 가드 */
export function stubGuard(checkWrite = vi.fn().mockResolvedValue(null)) {
  return {
    checkRead: vi.fn().mockResolvedValue(null),
    checkWrite,
    resolveProject: vi.fn().mockResolvedValue({
      ok: true,
      project: { id: 'p1', key: STUB_PROJECT.projectKey },
    }),
    run: (fn: () => Promise<unknown>) => fn(),
  } as unknown as McpToolGuard;
}
