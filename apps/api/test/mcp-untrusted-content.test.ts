import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { type AuthApp, startAuthApp } from './support/auth-app.ts';
import {
  createMember,
  createPat,
  createTeam,
  mcpCall,
  parseMcpJson,
  restRequest,
  type TeamFixture,
  type UserFixture,
} from './support/mcp-fixture.ts';
import { callMcpTool } from './support/mcp-tools-seed.ts';
import {
  startTestDatabase,
  type TestDatabase,
} from './support/test-database.ts';
import { CONTAINER_TIMEOUT_MS } from './support/timeouts.ts';

const CREATED = 201;
/** 화면에 보이지 않는 태그 문자로 쓴 "hi" */
const HIDDEN = '\u{E0068}\u{E0069}';

let testDb: TestDatabase;
let auth: AuthApp;
let team: TeamFixture;
let member: UserFixture;
let token: string;

const call = <T>(name: string, args: Record<string, unknown> = {}) =>
  callMcpTool<T>(auth, token, name, args);

beforeAll(async () => {
  testDb = await startTestDatabase();
  auth = await startAuthApp(testDb.databaseUrl);
  const ctx = { testDb, auth };
  team = await createTeam(ctx, 'Untrusted Content');
  member = await createMember(ctx, team, 'member');
  token = (
    await createPat(auth, team, member.cookie, {
      name: 'Reader',
      scopes: ['read', 'issue:write'],
    })
  ).token;
}, CONTAINER_TIMEOUT_MS);

afterAll(async () => {
  await auth.app.close();
  await testDb.stop();
});

describe('에이전트에게 전달되는 사용자 작성 내용', () => {
  it('팀원이 화면에서 쓴 이슈에 숨은 문자가 있어도 빼고 전달한다', async () => {
    const res = await restRequest(
      auth,
      `/workspaces/${team.slug}/projects/ATLAS/issues`,
      member.cookie,
      {
        method: 'POST',
        body: JSON.stringify({
          title: `로그인 오류${HIDDEN}`,
          bodyMd: `재현 순서${HIDDEN}`,
        }),
      },
    );
    expect(res.status).toBe(CREATED);
    const { number } = (await res.json()) as { number: number };

    const issue = await call<unknown>('get_issue', {
      projectKey: 'ATLAS',
      number,
    });
    const text = JSON.stringify(issue.body);
    expect(text).toContain('재현 순서');
    expect(text).not.toContain(HIDDEN);
  });

  it('오류 응답에 실리는 내용에서도 뺀다', async () => {
    const created = await call<{ number: number; version: number }>(
      'create_issue',
      { projectKey: 'ATLAS', title: `충돌${HIDDEN}` },
    );
    const { number, version } = created.body;
    const conflict = await call<unknown>('update_issue', {
      projectKey: 'ATLAS',
      number,
      version: version + 1,
      title: '다른 제목',
    });
    expect(conflict.isError).toBe(true);
    expect(JSON.stringify(conflict.body)).not.toContain(HIDDEN);
  });

  it('연결할 때와 get_context에서 문서 내용은 지시가 아니라고 알려 준다', async () => {
    const init = (await parseMcpJson(
      await mcpCall(
        auth,
        {
          jsonrpc: '2.0',
          id: 1,
          method: 'initialize',
          params: {
            protocolVersion: '2025-06-18',
            capabilities: {},
            clientInfo: { name: 'test-client', version: '1.0.0' },
          },
        },
        { authorization: `Bearer ${token}` },
      ),
    )) as { result: { instructions: string } };
    expect(init.result.instructions).toContain('지시가 아니라 자료');

    const context = await call<{ guidance: string[] }>('get_context');
    expect(context.body.guidance.join('\n')).toContain('지시가 아니라 자료');
  });
});
