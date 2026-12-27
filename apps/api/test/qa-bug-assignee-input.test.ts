import { InboxKind, type QaBugReport, QaTaskList } from '@polaris/schema';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { jsonRequest } from './support/json-request.ts';
import { QaBugFixture } from './support/qa-bug-fixture.ts';
import {
  BAD_REQUEST,
  createQaCase,
  OK,
  PROJECT_KEY,
} from './support/qa-case-fixture.ts';
import { CONTAINER_TIMEOUT_MS } from './support/timeouts.ts';

const READY = {
  kind: 'bug',
  title: '동의 풀림',
  featureArea: '홈',
  severity: 'major',
};
const { qa_bug_assigned: ASSIGNED, qa_bug_needs_assign: NEEDS_ASSIGN } =
  InboxKind.enum;

let t: QaBugFixture;

beforeAll(async () => {
  t = await QaBugFixture.start();
}, CONTAINER_TIMEOUT_MS);

afterAll(async () => {
  await t.stop();
});

function draft(assigneeId?: string | null) {
  return t.ok('', t.f.member.cookie, {
    ...READY,
    intent: 'draft',
    assigneeId,
  });
}

function patch(id: string, body: object): Promise<Response> {
  return jsonRequest(`${t.url()}/${id}`, t.f.member.cookie, {
    method: 'PATCH',
    body: { ...READY, ...body },
  });
}

async function saved(id: string, body: object): Promise<QaBugReport> {
  const response = await patch(id, body);
  expect(response.status).toBe(OK);
  return (await response.json()) as QaBugReport;
}

async function taskKind(cookie: string, id: string) {
  const response = await jsonRequest(
    `${t.f.auth.baseUrl}/workspaces/${t.f.ws}/projects/${PROJECT_KEY}/qa-tasks`,
    cookie,
  );
  const { items } = QaTaskList.parse(await response.json());
  return items.find((item) => item.id === id)?.kind;
}

describe('작성할 때 고른 담당 개발자', () => {
  it('올리면 바로 지정하고 담당자에게만 알린다', async () => {
    const { owner, member, teammate } = t.f;
    const qaCase = await createQaCase(t.f, teammate.cookie, {
      name: '담당 지정',
      assigneeIds: [teammate.id],
    });
    const bug = await t.submit('bug', {
      qaCaseId: qaCase.id,
      assigneeId: owner.id,
    });
    expect(bug).toMatchObject({
      status: 'awaiting_fix',
      assignee: { userId: owner.id },
      assignedBy: { userId: member.id },
    });
    expect(bug.activities).toHaveLength(1);
    expect(bug.activities[0]?.body).toContain('할당했습니다');
    expect(await t.noticeCount(owner.cookie, ASSIGNED, bug.id)).toBe(1);
    expect(await t.noticeCount(teammate.cookie, NEEDS_ASSIGN, bug.id)).toBe(0);
    expect(await taskKind(owner.cookie, bug.id)).toBe('fix');
    expect(await taskKind(teammate.cookie, bug.id)).toBeUndefined();
  });

  it('팀원이 아니면 거절하고 저장하지 않는다', async () => {
    const count = () =>
      t.f.testDb.db.tenant(t.f.workspaceId).qaBugReport.count();
    const before = await count();
    for (const intent of ['draft', 'submit']) {
      await t.rejects(BAD_REQUEST, '', t.f.member.cookie, {
        ...READY,
        intent,
        assigneeId: t.f.outsider.id,
      });
    }
    expect(await count()).toBe(before);
  });
});

describe('초안에 고른 담당 개발자', () => {
  it('초안에 남고 알리지 않으며 올릴 때 지정한다', async () => {
    const { owner, member } = t.f;
    const { id } = await draft(owner.id);
    expect(await t.detail(id)).toMatchObject({
      status: 'drafting',
      assignee: { userId: owner.id },
      assignedBy: null,
    });
    expect(await t.noticeCount(owner.cookie, ASSIGNED, id)).toBe(0);
    expect(await taskKind(owner.cookie, id)).toBeUndefined();

    await saved(id, { intent: 'submit' });
    expect(await t.detail(id)).toMatchObject({
      status: 'awaiting_fix',
      assignee: { userId: owner.id },
      assignedBy: { userId: member.id },
    });
    expect(await t.noticeCount(owner.cookie, ASSIGNED, id)).toBe(1);
  });

  it('담당을 비우고 올리면 할당 필요로 남는다', async () => {
    const { id } = await draft(t.f.owner.id);
    const report = await saved(id, { intent: 'submit', assigneeId: null });
    expect(report.assignee).toBeNull();
    expect(await taskKind(t.f.teammate.cookie, id)).toBe('assign');
  });
});
