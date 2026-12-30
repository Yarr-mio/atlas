import { expect } from 'vitest';
import { createPat, type TeamFixture } from './mcp-fixture.ts';
import { callMcpTool } from './mcp-tools-seed.ts';
import type { QaBugFixture } from './qa-bug-fixture.ts';
import { OTHER_PROJECT_KEY, PROJECT_KEY } from './qa-case-fixture.ts';

export const AGENT = '노트북 에이전트';

export interface QaBugReceipt {
  bugId: string;
  key: string;
  status: string;
  fixRound: number;
}

type ToolCall = [token: string, name: string, args?: Record<string, unknown>];

/** 버그 리포트 테스트의 팀에서 MCP 도구 호출 */
export class QaMcpClient {
  private readonly b: QaBugFixture;

  constructor(b: QaBugFixture) {
    this.b = b;
  }

  async token(
    cookie: string,
    scopes: string[],
    projectIds: string[] = [],
  ): Promise<string> {
    const { auth, ws } = this.b.f;
    const team = { slug: ws } as TeamFixture;
    const input = { name: AGENT, scopes, projectIds };
    return (await createPat(auth, team, cookie, input)).token;
  }

  /** 다른 프로젝트만 허용한 토큰 */
  async otherProjectToken(cookie: string): Promise<string> {
    const { testDb, workspaceId } = this.b.f;
    const other = await testDb.db
      .tenant(workspaceId)
      .project.findFirstOrThrow({ where: { key: OTHER_PROJECT_KEY } });
    return this.token(cookie, ['read', 'qa:write'], [other.id]);
  }

  async ok<T = QaBugReceipt>(...call: ToolCall): Promise<T> {
    const res = await this.call<T>(...call);
    expect(res.isError, JSON.stringify(res.body)).toBe(false);
    return res.body;
  }

  async refused(code: string, ...call: ToolCall): Promise<void> {
    const res = await this.call<{ code: string }>(...call);
    expect(res.isError).toBe(true);
    expect(res.body.code).toBe(code);
  }

  /** 성공이면 null, 거절이면 오류 코드 */
  async refusal(...call: ToolCall): Promise<string | null> {
    const res = await this.call<{ code: string }>(...call);
    return res.isError ? res.body.code : null;
  }

  private call<T>(...[token, name, args]: ToolCall) {
    return callMcpTool<T>(this.b.f.auth, token, name, {
      projectKey: PROJECT_KEY,
      ...args,
    });
  }
}
