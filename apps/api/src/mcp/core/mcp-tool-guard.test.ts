import { HttpStatus, Logger } from '@nestjs/common';
import { AgentScope, ErrorCode, type Project } from '@polaris/schema';
import { describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { AppError } from '@/common/errors/app-error.ts';
import type { McpPrincipal } from '@/mcp/core/mcp-principal.ts';
import { McpToolGuard } from '@/mcp/core/mcp-tool-guard.ts';
import { InMemoryTokenBucket } from '@/mcp/core/rate-limiter.ts';
import type { ProjectService } from '@/modules/project/project.service.ts';

function makePrincipal(overrides: Partial<McpPrincipal> = {}): McpPrincipal {
  return {
    actor: {
      workspaceId: 'ws-1',
      slug: 'polaris',
      name: 'Polaris',
      userId: 'user-1',
      role: 'member',
    },
    userName: '효찬',
    userEmail: 'test@example.com',
    grantId: 'grant-1',
    connectionId: 'grant-1',
    grantType: 'pat',
    clientName: 'PAT',
    scopes: new Set(['read', 'issue:write']),
    projectIds: new Set(),
    ...overrides,
  };
}

const PROJECTS: Project[] = [
  {
    id: 'proj-1',
    key: 'ATLAS',
    name: 'Atlas',
    agentDirectEdit: true,
    agentPlanningWritePolicy: 'direct_all',
    createdAt: '2026-12-01T00:00:00.000Z',
  },
  {
    id: 'proj-2',
    key: 'WEB',
    name: 'Web',
    agentDirectEdit: false,
    agentPlanningWritePolicy: 'propose_all',
    createdAt: '2026-12-01T00:00:00.000Z',
  },
];

describe('McpToolGuard', () => {
  it('read/write 스코프 부족과 프로젝트 제한을 차단한다', async () => {
    const projects = {
      get: vi.fn().mockResolvedValue(PROJECTS[1]),
      list: vi.fn().mockResolvedValue(PROJECTS),
    } as unknown as ProjectService;
    const guard = new McpToolGuard(new InMemoryTokenBucket(), projects);
    const limited = makePrincipal({
      scopes: new Set(['comment']),
      projectIds: new Set(['proj-1']),
    });

    expect(await guard.checkRead(limited)).toMatchObject({
      ok: false,
      code: 'agent.scope_insufficient',
    });
    expect(
      await guard.checkWrite(limited, AgentScope.enum['issue:write']),
    ).toMatchObject({
      ok: false,
      code: 'agent.scope_insufficient',
    });
    expect(await guard.resolveProject(limited, 'WEB')).toMatchObject({
      ok: false,
      code: 'agent.project_forbidden',
    });
    expect([...(await guard.allowedProjectKeys(limited))]).toEqual(['ATLAS']);
  });

  it('AppError와 ZodError를 구조화된 MCP 에러 결과로 변환한다', async () => {
    const guard = new McpToolGuard(
      new InMemoryTokenBucket(),
      {} as ProjectService,
    );
    const appFailure = await guard.run(() =>
      Promise.reject(
        new AppError(
          ErrorCode.IssueVersionConflict,
          HttpStatus.CONFLICT,
          '충돌',
          { current: { version: 2 } },
        ),
      ),
    );
    expect(appFailure).toEqual({
      ok: false,
      code: ErrorCode.IssueVersionConflict,
      message: '충돌',
      details: { current: { version: 2 } },
    });

    const zodFailure = await guard.run(() => {
      z.object({ q: z.string().min(1) }).parse({ q: '' });
      return Promise.resolve({ ok: true as const, data: null });
    });
    expect(zodFailure).toMatchObject({
      ok: false,
      code: 'agent.invalid_input',
    });
  });

  it('예상치 못한 예외는 로그만 남기고 일반 내부 오류 결과로 감싼다', async () => {
    const logSpy = vi
      .spyOn(Logger.prototype, 'error')
      .mockImplementation(() => undefined);
    try {
      const guard = new McpToolGuard(
        new InMemoryTokenBucket(),
        {} as ProjectService,
      );
      const failure = await guard.run(() =>
        Promise.reject(new Error('secret database password')),
      );
      expect(failure).toEqual({
        ok: false,
        code: ErrorCode.ServerInternal,
        message: '요청을 처리하는 중 서버 오류가 발생했습니다.',
      });
      expect(logSpy).toHaveBeenCalledTimes(1);
    } finally {
      logSpy.mockRestore();
    }
  });

  it('토큰/팀 속도 제한 초과 시 agent.rate_limited를 반환한다', async () => {
    const guard = new McpToolGuard(
      {
        consume: vi
          .fn()
          .mockResolvedValue({ allowed: false, retryAfterMs: 1500 }),
      },
      {} as ProjectService,
    );
    const failure = await guard.checkWrite(
      makePrincipal(),
      AgentScope.enum['issue:write'],
    );
    expect(failure).toMatchObject({
      ok: false,
      code: 'agent.rate_limited',
    });
  });

  it('checkWriteAny는 허용 스코프 중 하나라도 있으면 통과한다', async () => {
    const guard = new McpToolGuard(
      new InMemoryTokenBucket(),
      {} as ProjectService,
    );
    const proposeOnly = makePrincipal({ scopes: new Set(['propose']) });
    expect(
      await guard.checkWriteAny(proposeOnly, [
        AgentScope.enum.propose,
        AgentScope.enum.write,
      ]),
    ).toBeNull();
    expect(
      await guard.checkWriteAny(proposeOnly, [
        AgentScope.enum.write,
        AgentScope.enum['issue:write'],
      ]),
    ).toMatchObject({ ok: false, code: 'agent.scope_insufficient' });
  });
});
