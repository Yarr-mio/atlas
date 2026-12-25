import {
  InboxKind,
  type InboxList,
  InboxTargetType,
  type QaCase,
  QaCompletion,
  SseEntity,
} from '@polaris/schema';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { RealtimeBus } from '@/infra/realtime/index.ts';
import { jsonRequest } from './support/json-request.ts';
import { CONFLICT, FORBIDDEN, QaBugFixture } from './support/qa-bug-fixture.ts';
import {
  BAD_REQUEST,
  callQa,
  CREATED,
  createQaCase,
  NOT_FOUND,
  OK,
  OTHER_PROJECT_KEY,
} from './support/qa-case-fixture.ts';
import { writeTcRows } from './support/qa-tc-content.ts';
import { CONTAINER_TIMEOUT_MS } from './support/timeouts.ts';

let t: QaBugFixture;

beforeAll(async () => {
  t = await QaBugFixture.start();
}, CONTAINER_TIMEOUT_MS);

afterAll(async () => {
  await t.stop();
});

/** 지정한 사람 teammate, 담당 member */
function newCase(name: string): Promise<QaCase> {
  return createQaCase(t.f, t.f.teammate.cookie, {
    name,
    assigneeIds: [t.f.member.id],
  });
}

/** 두 조건을 모두 채운 QA 건 */
async function readyCase(name: string): Promise<QaCase> {
  const qaCase = await newCase(name);
  await writeTcRows(t.f, qaCase.id, [{ blocker: true, result: 'pass' }]);
  return qaCase;
}

function act(
  id: string,
  action: 'request' | 'confirm' | 'return',
  cookie = t.f.member.cookie,
  body: Record<string, unknown> = {},
): Promise<Response> {
  return callQa(t.f, `/${id}/completion/${action}`, cookie, {
    method: 'POST',
    body,
  });
}

async function acted(...input: Parameters<typeof act>): Promise<QaCase> {
  const response = await act(...input);
  expect(response.status).toBe(CREATED);
  return (await response.json()) as QaCase;
}

async function completionOf(id: string): Promise<QaCompletion> {
  const response = await callQa(t.f, `/${id}/completion`, t.f.owner.cookie);
  expect(response.status).toBe(OK);
  return QaCompletion.parse(await response.json());
}

function setStatus(id: string, status: string, cookie = t.f.member.cookie) {
  return callQa(t.f, `/${id}`, cookie, { method: 'PATCH', body: { status } });
}

async function openNotices(cookie: string, qaCaseId: string): Promise<number> {
  const response = await jsonRequest(
    `${t.f.auth.baseUrl}/workspaces/${t.f.ws}/inbox?tab=open`,
    cookie,
  );
  return ((await response.json()) as InboxList).items.filter(
    (item) =>
      item.kind === InboxKind.enum.qa_case_completion &&
      item.target.type === InboxTargetType.QaCase &&
      item.target.qaCaseId === qaCaseId,
  ).length;
}

describe('완료 조건', () => {
  it('TC가 없거나 배포 차단 표시가 없으면 조건 1은 미충족이다', async () => {
    const qaCase = await newCase('차단 없음');
    const empty = { met: false, passed: 0, total: 0, remaining: [] };
    expect((await completionOf(qaCase.id)).blockers).toEqual(empty);
    await writeTcRows(t.f, qaCase.id, [{ result: 'pass' }]);
    expect((await completionOf(qaCase.id)).blockers).toEqual(empty);
  });

  it('통과하지 못한 배포 차단 TC와 열린 Critical, Major를 돌려준다', async () => {
    const qaCase = await newCase('조건 미충족');
    await writeTcRows(t.f, qaCase.id, [
      { blocker: true, result: 'pass' },
      { blocker: true, result: 'fail' },
      { result: 'fail' },
    ]);
    const inCase = { qaCaseId: qaCase.id };
    const major = await t.submit('bug', inCase);
    const critical = await t.submit('bug', { ...inCase, severity: 'critical' });
    const minor = await t.submit('bug', { ...inCase, severity: 'minor' });
    const incident = await t.submit('incident', inCase);
    await t.submit('bug');

    expect(await completionOf(qaCase.id)).toEqual({
      blockers: {
        met: false,
        passed: 1,
        total: 2,
        remaining: [{ key: 'TC-02', state: 'fail' }],
      },
      bugs: {
        met: false,
        open: [
          { key: major.key, severity: 'major' },
          { key: critical.key, severity: 'critical' },
        ],
      },
      rounds: [
        {
          round: 'first',
          counts: { pass: 1, fail: 2, inProgress: 0, notRun: 0 },
          bugs: [major, critical, minor, incident].map(({ key, severity }) => ({
            key,
            severity,
          })),
        },
      ],
      activities: [],
    });

    for (const bug of [major, critical]) {
      await t.ok(`/${bug.id}/hold`, t.f.teammate.cookie, {
        reason: 'next_release',
        memo: '다음 배포로',
      });
    }
    expect((await completionOf(qaCase.id)).bugs).toEqual({
      met: true,
      open: [],
    });
  });
});

describe('완료 요청', () => {
  it('조건을 채우면 메모 없이 요청하고 지정한 사람에게 알린다', async () => {
    const qaCase = await readyCase('조건 충족');
    const publish = vi.spyOn(t.f.auth.app.get(RealtimeBus), 'publish');
    const requested = await acted(qaCase.id, 'request');
    expect(requested.status).toBe('awaiting_confirmation');
    expect(publish).toHaveBeenCalledWith(
      t.f.workspaceId,
      expect.objectContaining({
        entity: SseEntity.enum.qa_case,
        id: qaCase.id,
      }),
      expect.objectContaining({
        entity: SseEntity.enum.inbox_item,
        id: t.f.teammate.id,
      }),
    );
    publish.mockRestore();
    expect(await openNotices(t.f.teammate.cookie, qaCase.id)).toBe(1);
    expect(await openNotices(t.f.member.cookie, qaCase.id)).toBe(0);
    expect(await openNotices(t.f.owner.cookie, qaCase.id)).toBe(0);
    expect((await completionOf(qaCase.id)).activities).toMatchObject([
      {
        type: 'completion_requested',
        actor: { userId: t.f.member.id },
        memo: null,
      },
    ]);
  });

  it.each([
    ['배포 차단 TC 실패', 'fail', false],
    ['열린 Major 리포트', 'pass', true],
  ] as const)(
    '%s면 남은 문제를 적어야 요청할 수 있다',
    async (name, result, withBug) => {
      const qaCase = await newCase(name);
      await writeTcRows(t.f, qaCase.id, [{ blocker: true, result }]);
      if (withBug) {
        await t.submit('bug', { qaCaseId: qaCase.id });
      }
      for (const body of [{}, { memo: '   ' }]) {
        const rejected = await act(qaCase.id, 'request', undefined, body);
        expect(rejected.status).toBe(BAD_REQUEST);
        expect(await rejected.json()).toMatchObject({
          code: 'qa.completion_memo_required',
        });
      }
      const requested = await acted(qaCase.id, 'request', undefined, {
        memo: ' 1.4.1에서 수정 예정 ',
      });
      expect(requested.status).toBe('awaiting_confirmation');
      expect((await completionOf(qaCase.id)).activities[0]?.memo).toBe(
        '1.4.1에서 수정 예정',
      );
    },
  );

  it('담당자가 아니면 지정한 사람도 요청할 수 없다', async () => {
    const qaCase = await readyCase('요청 권한');
    for (const user of [t.f.teammate, t.f.owner]) {
      const rejected = await act(qaCase.id, 'request', user.cookie);
      expect(rejected.status).toBe(FORBIDDEN);
      expect(await rejected.json()).toMatchObject({
        code: 'qa.completion_forbidden',
      });
    }
  });

  it('지정한 사람이 직접 요청하면 다른 담당자에게 알린다', async () => {
    const { member, owner } = t.f;
    const qaCase = await createQaCase(t.f, member.cookie, {
      name: '직접 요청',
      assigneeIds: [member.id, owner.id],
    });
    await acted(qaCase.id, 'request', member.cookie, { memo: 'TC 없음' });
    expect(await openNotices(owner.cookie, qaCase.id)).toBe(1);
    expect(await openNotices(member.cookie, qaCase.id)).toBe(0);
  });
});

describe('완료 확인과 되돌리기', () => {
  it('지정한 사람이 아닌 팀원도 확인하고 기록과 알림을 정리한다', async () => {
    const qaCase = await readyCase('확인');
    await acted(qaCase.id, 'request');
    const confirmed = await acted(qaCase.id, 'confirm', t.f.owner.cookie);
    expect(confirmed.status).toBe('done');
    expect(await openNotices(t.f.teammate.cookie, qaCase.id)).toBe(0);
    expect((await completionOf(qaCase.id)).activities).toMatchObject([
      { type: 'completion_requested', actor: { userId: t.f.member.id } },
      { type: 'completion_confirmed', actor: { userId: t.f.owner.id } },
    ]);
  });

  it('되돌리면 2차 테스트가 되고 다시 요청하면 다시 알린다', async () => {
    const qaCase = await readyCase('되돌리기');
    await acted(qaCase.id, 'request');
    const returned = await acted(qaCase.id, 'return', t.f.teammate.cookie);
    expect(returned.status).toBe('second_test');
    expect(await openNotices(t.f.teammate.cookie, qaCase.id)).toBe(0);
    await acted(qaCase.id, 'request');
    expect(await openNotices(t.f.teammate.cookie, qaCase.id)).toBe(1);
    expect(
      (await completionOf(qaCase.id)).activities.map(({ type }) => type),
    ).toEqual([
      'completion_requested',
      'completion_returned',
      'completion_requested',
    ]);
  });

  it('확인 대기가 아니면 확인, 되돌리기, 중복 요청을 거절한다', async () => {
    const qaCase = await readyCase('상태 충돌');
    for (const action of ['confirm', 'return'] as const) {
      expect((await act(qaCase.id, action)).status).toBe(CONFLICT);
    }
    await acted(qaCase.id, 'request');
    expect((await act(qaCase.id, 'request')).status).toBe(CONFLICT);
    await acted(qaCase.id, 'confirm');
    for (const action of ['request', 'confirm', 'return'] as const) {
      expect((await act(qaCase.id, action)).status).toBe(CONFLICT);
    }
  });

  it('동시에 확인하고 되돌리면 하나만 처리한다', async () => {
    const qaCase = await readyCase('동시 처리');
    await acted(qaCase.id, 'request');
    const results = await Promise.all([
      act(qaCase.id, 'confirm', t.f.teammate.cookie),
      act(qaCase.id, 'return', t.f.owner.cookie),
    ]);
    expect(results.map(({ status }) => status).sort()).toEqual([
      CREATED,
      CONFLICT,
    ]);
    expect((await completionOf(qaCase.id)).activities).toHaveLength(2);
  });

  it('다른 팀과 다른 프로젝트에서는 없는 것으로 답한다', async () => {
    const qaCase = await readyCase('격리');
    const path = `/${qaCase.id}/completion`;
    const outsider = await callQa(t.f, path, t.f.outsider.cookie);
    expect(outsider.status).toBe(NOT_FOUND);
    expect((await act(qaCase.id, 'confirm', t.f.outsider.cookie)).status).toBe(
      NOT_FOUND,
    );
    const otherProject = await callQa(
      t.f,
      `${path}/confirm`,
      t.f.member.cookie,
      { method: 'POST', body: {}, projectKey: OTHER_PROJECT_KEY },
    );
    expect(otherProject.status).toBe(NOT_FOUND);
  });
});

describe('상태 직접 변경', () => {
  it('확인 대기와 완료로 바꾸거나 확인 대기에서 벗어날 수 없다', async () => {
    const qaCase = await readyCase('직접 변경');
    for (const status of ['awaiting_confirmation', 'done']) {
      const rejected = await setStatus(qaCase.id, status);
      expect(rejected.status).toBe(CONFLICT);
      expect(await rejected.json()).toMatchObject({
        code: 'qa.status_needs_completion',
      });
    }
    await acted(qaCase.id, 'request');
    expect((await setStatus(qaCase.id, 'first_test')).status).toBe(CONFLICT);
    await acted(qaCase.id, 'confirm');
    expect((await setStatus(qaCase.id, 'second_test')).status).toBe(OK);
  });
});
