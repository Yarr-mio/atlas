import { randomUUID } from 'node:crypto';
import { QaTcActorKind, type QaTcHistoryPage } from '@polaris/schema';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { jsonRequest } from './support/json-request.ts';
import { QaBugFixture } from './support/qa-bug-fixture.ts';
import {
  CREATED,
  createQaCase,
  PROJECT_KEY,
} from './support/qa-case-fixture.ts';
import { QaMcpClient } from './support/qa-mcp-client.ts';
import {
  agentInput,
  agentParams,
  agentService,
  draftSheet,
} from './support/qa-tc-agent-fixture.ts';
import { createWorkbook, type QaTcContext } from './support/qa-tc-fixture.ts';
import { CONTAINER_TIMEOUT_MS } from './support/timeouts.ts';

let b: QaBugFixture;
let mcp: QaMcpClient;
/** 버그 담당 개발자 owner의 토큰 */
let devRead: string;
let devWriteOnly: string;
let reporter: string;
let otherProject: string;

beforeAll(async () => {
  b = await QaBugFixture.start();
  mcp = new QaMcpClient(b);
  const { owner, member } = b.f;
  devRead = await mcp.token(owner.cookie, ['read']);
  devWriteOnly = await mcp.token(owner.cookie, ['qa:write']);
  reporter = await mcp.token(member.cookie, ['read']);
  otherProject = await mcp.otherProjectToken(owner.cookie);
}, CONTAINER_TIMEOUT_MS);

afterAll(() => b.stop());

describe('QA 진행 조회 MCP 도구', () => {
  it('내 할 일과 담당 후보는 지금 맡은 버그를 보여 준다', async () => {
    const bug = await b.assigned('bug');
    const tasks = await mcp.ok<{ items: { key: string; kind: string }[] }>(
      devRead,
      'list_my_qa_tasks',
      { kind: 'fix' },
    );
    expect(tasks.items).toContainEqual(
      expect.objectContaining({ key: bug.key, kind: 'fix' }),
    );
    const mine = await mcp.ok<{ items: { key: string }[] }>(
      reporter,
      'list_my_qa_tasks',
      { kind: 'fix' },
    );
    expect(mine.items).toHaveLength(0);

    const people = await mcp.ok<{
      items: { userId: string; fixCount: number }[];
    }>(devRead, 'list_qa_bug_assignees');
    const owner = people.items.find(({ userId }) => userId === b.f.owner.id);
    expect(owner?.fixCount).toBeGreaterThan(0);
  });

  it('완료 조건과 AI가 만든 TC 변경 이력을 조회한다', async () => {
    const { f } = b;
    const context: QaTcContext = { testDb: f.testDb, f, auth: f.auth };
    const qaCase = await createQaCase(f, f.member.cookie, {
      name: '결제 QA',
      assigneeIds: [f.member.id],
    });
    await createWorkbook(context, qaCase.id);
    await agentService(context).saveAgentDraft(
      f.member.id,
      agentParams(context, qaCase.id),
      agentInput(draftSheet().operations, 1, randomUUID()),
      randomUUID(),
    );

    const completion = await mcp.ok(devRead, 'get_qa_completion', {
      qaKey: qaCase.key,
    });
    expect(completion).toMatchObject({
      qaCaseId: qaCase.id,
      met: false,
      rounds: [expect.objectContaining({ round: 'first' })],
    });

    const changes = await mcp.ok<QaTcHistoryPage>(
      devRead,
      'list_qa_tc_changes',
      {
        qaCaseId: qaCase.id,
        actorKind: QaTcActorKind.agent,
      },
    );
    expect(changes.items).toHaveLength(1);
    expect(changes.items[0]).toMatchObject({
      actorKind: 'agent',
      actor: { userId: f.member.id },
      itemsTruncated: false,
    });
  });

  it('장애 리포트 목록과 본문을 조회한다', async () => {
    const created = await jsonRequest(
      `${b.f.auth.baseUrl}/workspaces/${b.f.ws}/projects/${PROJECT_KEY}/qa-incidents`,
      b.f.member.cookie,
      { method: 'POST', body: { type: 'report', title: '결제 지연' } },
    );
    expect(created.status).toBe(CREATED);
    const list = await mcp.ok<{ items: { key: string; title: string }[] }>(
      devRead,
      'list_qa_incident_reports',
      { type: 'report' },
    );
    const [item] = list.items;
    expect(item?.title).toBe('결제 지연');
    const report = await mcp.ok<{ body: { content: string } }>(
      devRead,
      'get_qa_incident_report',
      { incidentKey: item?.key },
    );
    expect(report.body.content).toContain(`문서번호 / 장애번호: ${item?.key}`);
    expect(report.body.content).toContain('## 1. 요약 및 영향 범위');
  });

  it('조회 도구도 read 스코프와 프로젝트 제한을 지킨다', async () => {
    const qaCaseId = randomUUID();
    for (const [name, args] of [
      ['list_my_qa_tasks', {}],
      ['list_qa_bug_assignees', {}],
      ['get_qa_completion', { qaCaseId }],
      ['list_qa_tc_changes', { qaCaseId }],
      ['list_qa_incident_reports', {}],
      ['get_qa_incident_report', { seq: 1 }],
    ] as const) {
      await mcp.refused('agent.scope_insufficient', devWriteOnly, name, args);
      await mcp.refused('agent.project_forbidden', otherProject, name, args);
    }
  });
});
