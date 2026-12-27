import { randomUUID } from 'node:crypto';
import {
  InboxKind,
  type QaTask,
  type QaTaskKind,
  QaTaskList,
  type QaTcContent,
} from '@polaris/schema';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { jsonRequest } from './support/json-request.ts';
import { QaBugFixture } from './support/qa-bug-fixture.ts';
import {
  callQa,
  createQaCase,
  NOT_FOUND,
  OK,
  PROJECT_KEY,
} from './support/qa-case-fixture.ts';
import { CONTAINER_TIMEOUT_MS } from './support/timeouts.ts';

const FIX = { cause: '원인', action: '조치', deploy: 'STG 1.4.1' };
const TEXT = randomUUID();
const STATUS = randomUUID();
const SHEET = randomUUID();

let t: QaBugFixture;

beforeAll(async () => {
  t = await QaBugFixture.start();
}, CONTAINER_TIMEOUT_MS);

afterAll(async () => {
  await t.stop();
});

function requestTasks(cookie: string, ws = t.f.ws): Promise<Response> {
  return jsonRequest(
    `${t.f.auth.baseUrl}/workspaces/${ws}/projects/${PROJECT_KEY}/qa-tasks`,
    cookie,
  );
}

async function tasksOf(cookie: string): Promise<QaTask[]> {
  const response = await requestTasks(cookie);
  expect(response.status).toBe(OK);
  return QaTaskList.parse(await response.json()).items;
}

/** 그 리포트나 QA 건이 목록에 있으면 할 일 종류 */
async function kindOf(
  cookie: string,
  id: string,
): Promise<QaTaskKind | undefined> {
  return (await tasksOf(cookie)).find((item) => item.id === id)?.kind;
}

function tcRow(name: string, cells: Record<string, string> = {}) {
  return { id: randomUUID(), name, result: null, note: '', cells };
}

async function writeTc(qaCaseId: string, rows: ReturnType<typeof tcRow>[]) {
  const content: QaTcContent = {
    sheets: [
      {
        id: SHEET,
        name: '시트1',
        columns: [
          { id: TEXT, label: '', title: '테스트 항목', type: 'text' },
          { id: STATUS, label: '', title: '진행', type: 'status' },
        ],
        rows,
      },
    ],
  };
  await t.f.testDb.db.tenant(t.f.workspaceId).qaTcWorkbook.updateMany({
    where: { qaCaseId },
    data: { content, state: null },
  });
}

describe('내 할 일의 리포트', () => {
  it('담당 개발자에게 수정, 요청 대상에게 재검증으로 보이고 완료하면 빠진다', async () => {
    const { owner, member, teammate } = t.f;
    const bug = await t.assigned('bug');
    expect(await kindOf(owner.cookie, bug.id)).toBe('fix');
    expect(await kindOf(member.cookie, bug.id)).toBeUndefined();
    expect(await kindOf(teammate.cookie, bug.id)).toBeUndefined();

    await t.ok(`/${bug.id}/start-fix`, owner.cookie, {});
    await t.ok(`/${bug.id}/fix`, owner.cookie, FIX);
    expect(await kindOf(owner.cookie, bug.id)).toBeUndefined();
    const reverify = (await tasksOf(member.cookie)).find(
      (item) => item.id === bug.id,
    );
    expect(reverify).toMatchObject({
      kind: 'reverify',
      status: 'awaiting_reverify',
      fixRound: 1,
      deploy: FIX.deploy,
      requestedBy: { userId: owner.id },
    });

    await t.ok(`/${bug.id}/reverify`, member.cookie, {
      result: 'fail',
      environment: 'stg',
      memo: '아직 풀림',
    });
    expect(await kindOf(member.cookie, bug.id)).toBeUndefined();
    expect(
      (await tasksOf(owner.cookie)).find((item) => item.id === bug.id),
    ).toMatchObject({ kind: 'fix', reopened: true, fixRound: 1 });

    await t.ok(`/${bug.id}/start-fix`, owner.cookie, {});
    await t.ok(`/${bug.id}/fix`, owner.cookie, {
      ...FIX,
      verifierId: teammate.id,
    });
    expect(await kindOf(teammate.cookie, bug.id)).toBe('reverify');
    expect(await kindOf(member.cookie, bug.id)).toBeUndefined();

    await t.ok(`/${bug.id}/reverify`, teammate.cookie, {
      result: 'pass',
      environment: 'stg',
    });
    for (const user of [owner, member, teammate]) {
      expect(await kindOf(user.cookie, bug.id)).toBeUndefined();
    }
  });

  it('긴급 리포트가 먼저 오고 보류하면 빠진다', async () => {
    const urgent = await t.assigned('bug', { urgent: true });
    const normal = await t.assigned('bug');
    const items = await tasksOf(t.f.owner.cookie);
    expect(items[0]).toMatchObject({ id: urgent.id, urgent: true });
    expect(items.some((item) => item.id === normal.id)).toBe(true);

    await t.ok(`/${urgent.id}/hold`, t.f.teammate.cookie, {
      reason: 'duplicate',
      memo: '중복',
    });
    expect(await kindOf(t.f.owner.cookie, urgent.id)).toBeUndefined();
  });
});

describe('할당 필요', () => {
  it('담당 없는 리포트는 팀원 모두에게 보이고 지정하면 담당자의 수정으로 바뀐다', async () => {
    const { owner, member, teammate } = t.f;
    const bug = await t.submit('bug');
    for (const user of [owner, member, teammate]) {
      expect(
        (await tasksOf(user.cookie)).find((item) => item.id === bug.id),
      ).toMatchObject({
        kind: 'assign',
        status: 'awaiting_fix',
        qaCaseKey: null,
        requestedBy: { userId: member.id },
      });
    }

    await t.ok(`/${bug.id}/assign`, teammate.cookie, { assigneeId: owner.id });
    expect(await kindOf(owner.cookie, bug.id)).toBe('fix');
    expect(await kindOf(member.cookie, bug.id)).toBeUndefined();
    expect(await kindOf(teammate.cookie, bug.id)).toBeUndefined();
  });

  it('내가 맡은 수정 다음에 온다', async () => {
    const mine = await t.assigned('bug');
    const open = await t.submit('bug');
    const ids = (await tasksOf(t.f.owner.cookie)).map(({ id }) => id);
    expect(ids).toContain(open.id);
    expect(ids.indexOf(mine.id)).toBeLessThan(ids.indexOf(open.id));
  });

  it('작성 중, 보류, 완료와 장애 종류는 보이지 않는다', async () => {
    const { member } = t.f;
    const draft = await t.ok('', member.cookie, {
      kind: 'bug',
      intent: 'draft',
      title: '초안',
    });
    const held = await t.submit('bug');
    await t.ok(`/${held.id}/hold`, member.cookie, {
      reason: 'duplicate',
      memo: '중복',
    });
    const done = await t.submit('bug');
    await t.f.testDb.db.tenant(t.f.workspaceId).qaBugReport.updateMany({
      where: { id: done.id },
      data: { status: 'done' },
    });
    const incident = await t.incident();
    for (const { id } of [draft, held, done, incident]) {
      expect(await kindOf(member.cookie, id)).toBeUndefined();
    }
  });
});

describe('내 할 일의 QA 건과 TC', () => {
  it('담당자 모두에게 미실행 TC를 보이고 결과가 있는 행과 빈 행은 뺀다', async () => {
    const { owner, member, teammate } = t.f;
    const qaCase = await createQaCase(t.f, member.cookie, {
      name: '저장 목록 개편',
      assigneeIds: [owner.id, teammate.id],
    });
    await callQa(t.f, `/${qaCase.id}/tc-workbook`, member.cookie, {
      method: 'POST',
    });
    const todo = tcRow('', { [TEXT]: '동의 유지' });
    const running = tcRow('TC1', { [STATUS]: 'in_progress' });
    await writeTc(qaCase.id, [
      tcRow('TC0', { [STATUS]: 'pass' }),
      todo,
      running,
      tcRow('실패한 TC', { [STATUS]: 'fail' }),
      tcRow(''),
    ]);

    for (const user of [owner, teammate]) {
      const mine = (await tasksOf(user.cookie)).filter(
        (item) => item.qaCaseKey === qaCase.key,
      );
      expect(mine).toMatchObject([
        { kind: 'case', id: qaCase.id, tcDone: 2, tcTotal: 4 },
        {
          kind: 'test',
          id: todo.id,
          key: 'TC-02',
          title: '동의 유지',
          sheetId: SHEET,
          result: null,
        },
        { kind: 'test', id: running.id, key: 'TC1', result: 'in_progress' },
      ]);
    }
    expect(await kindOf(member.cookie, qaCase.id)).toBeUndefined();
    expect(await kindOf(member.cookie, todo.id)).toBeUndefined();

    await t.f.testDb.db.tenant(t.f.workspaceId).qaCase.updateMany({
      where: { id: qaCase.id },
      data: { status: 'done' },
    });
    expect(await kindOf(owner.cookie, qaCase.id)).toBeUndefined();
    expect(await kindOf(owner.cookie, todo.id)).toBeUndefined();
  });

  it('다른 팀에는 없는 것으로 답한다', async () => {
    expect((await requestTasks(t.f.outsider.cookie)).status).toBe(NOT_FOUND);
  });
});

describe('할당 필요 알림', () => {
  it('QA 건을 만든 사람에게 보내고 담당자에게는 보내지 않는다', async () => {
    const { owner, member, teammate } = t.f;
    const qaCase = await createQaCase(t.f, teammate.cookie, {
      name: '할당 알림',
      assigneeIds: [owner.id],
    });
    const bug = await t.submit('bug', { qaCaseId: qaCase.id });
    const kind = InboxKind.enum.qa_bug_needs_assign;
    expect(await t.noticeCount(teammate.cookie, kind, bug.id)).toBe(1);
    expect(await t.noticeCount(owner.cookie, kind, bug.id)).toBe(0);
    expect(await t.noticeCount(member.cookie, kind, bug.id)).toBe(0);
  });

  it('만든 사람이 직접 올리면 QA 건 담당자에게 보낸다', async () => {
    const { owner, member } = t.f;
    const qaCase = await createQaCase(t.f, member.cookie, {
      name: '직접 올림',
      assigneeIds: [member.id, owner.id],
    });
    const bug = await t.submit('bug', { qaCaseId: qaCase.id });
    const kind = InboxKind.enum.qa_bug_needs_assign;
    expect(await t.noticeCount(owner.cookie, kind, bug.id)).toBe(1);
    expect(await t.noticeCount(member.cookie, kind, bug.id)).toBe(0);
  });
});
