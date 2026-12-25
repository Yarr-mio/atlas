import { randomUUID } from 'node:crypto';
import {
  type InboxItem,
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
import { QaBugFixture } from './support/qa-bug-fixture.ts';
import {
  callQa,
  CREATED,
  createQaCase,
  OK,
} from './support/qa-case-fixture.ts';
import { writeTcSheet } from './support/qa-tc-content.ts';
import { CONTAINER_TIMEOUT_MS } from './support/timeouts.ts';

const FIRST = randomUUID();
const SECOND = randomUUID();
const FIRST_COLUMN = {
  id: FIRST,
  label: '',
  title: '1차',
  type: 'status' as const,
};
const SECOND_COLUMN = { ...FIRST_COLUMN, id: SECOND, title: '2차' };
const NONE = { pass: 0, fail: 0, inProgress: 0, notRun: 0 };

let t: QaBugFixture;

beforeAll(async () => {
  t = await QaBugFixture.start();
}, CONTAINER_TIMEOUT_MS);

afterAll(async () => {
  await t.stop();
});

/** 지정한 사람 teammate, 담당 member와 owner */
function newCase(name: string): Promise<QaCase> {
  return createQaCase(t.f, t.f.teammate.cookie, {
    name,
    assigneeIds: [t.f.member.id, t.f.owner.id],
  });
}

async function act(
  id: string,
  action: 'request' | 'return' | 'confirm',
  cookie: string,
  memo?: string,
): Promise<QaCase> {
  const response = await callQa(t.f, `/${id}/completion/${action}`, cookie, {
    method: 'POST',
    body: memo === undefined ? {} : { memo },
  });
  expect(response.status).toBe(CREATED);
  return (await response.json()) as QaCase;
}

async function completionOf(id: string): Promise<QaCompletion> {
  const response = await callQa(t.f, `/${id}/completion`, t.f.owner.cookie);
  expect(response.status).toBe(OK);
  return QaCompletion.parse(await response.json());
}

async function returnNotices(
  cookie: string,
  qaCaseId: string,
  tab: 'open' | 'resolved' = 'open',
): Promise<InboxItem[]> {
  const response = await jsonRequest(
    `${t.f.auth.baseUrl}/workspaces/${t.f.ws}/inbox?tab=${tab}`,
    cookie,
  );
  return ((await response.json()) as InboxList).items.filter(
    (item) =>
      item.kind === InboxKind.enum.qa_case_returned &&
      item.target.type === InboxTargetType.QaCase &&
      item.target.qaCaseId === qaCaseId,
  );
}

describe('되돌리기 알림', () => {
  it('마지막으로 완료를 요청한 담당자에게만 알리고 이유를 기록한다', async () => {
    const { member, owner, teammate } = t.f;
    const qaCase = await newCase('마지막 요청자');
    await act(qaCase.id, 'request', owner.cookie, '남은 문제');
    await act(qaCase.id, 'return', teammate.cookie);
    expect(await returnNotices(owner.cookie, qaCase.id)).toHaveLength(1);

    await act(qaCase.id, 'request', member.cookie, '남은 문제');
    const publish = vi.spyOn(t.f.auth.app.get(RealtimeBus), 'publish');
    await act(qaCase.id, 'return', teammate.cookie, ' 결제 다시 확인 ');
    expect(publish).toHaveBeenCalledWith(
      t.f.workspaceId,
      expect.objectContaining({ entity: SseEntity.enum.qa_case }),
      expect.objectContaining({
        entity: SseEntity.enum.inbox_item,
        id: teammate.id,
      }),
      expect.objectContaining({
        entity: SseEntity.enum.inbox_item,
        id: member.id,
      }),
    );
    publish.mockRestore();

    expect(await returnNotices(member.cookie, qaCase.id)).toMatchObject([
      { actor: { id: teammate.id } },
    ]);
    expect(await returnNotices(owner.cookie, qaCase.id)).toHaveLength(0);
    expect(await returnNotices(teammate.cookie, qaCase.id)).toHaveLength(0);
    expect((await completionOf(qaCase.id)).activities.at(-1)).toMatchObject({
      type: 'completion_returned',
      memo: '결제 다시 확인',
    });
  });

  it('요청한 사람이 직접 되돌리면 보내지 않고 이유는 비워 둘 수 있다', async () => {
    const { member, owner } = t.f;
    const qaCase = await newCase('직접 되돌리기');
    await act(qaCase.id, 'request', member.cookie, '남은 문제');
    await act(qaCase.id, 'return', member.cookie);
    expect(await returnNotices(member.cookie, qaCase.id)).toHaveLength(0);
    expect(await returnNotices(owner.cookie, qaCase.id)).toHaveLength(0);
    expect((await completionOf(qaCase.id)).activities.at(-1)?.memo).toBeNull();
  });

  it('다른 담당자가 다시 요청해도 해결되고, 또 되돌리면 미해결로 돌아온다', async () => {
    const { member, owner, teammate } = t.f;
    const qaCase = await newCase('해결 처리');
    await act(qaCase.id, 'request', member.cookie, '남은 문제');
    await act(qaCase.id, 'return', teammate.cookie);
    await act(qaCase.id, 'request', owner.cookie, '남은 문제');
    expect(await returnNotices(member.cookie, qaCase.id)).toHaveLength(0);
    expect(
      await returnNotices(member.cookie, qaCase.id, 'resolved'),
    ).toHaveLength(1);

    await act(qaCase.id, 'return', teammate.cookie);
    await act(qaCase.id, 'request', member.cookie, '남은 문제');
    await act(qaCase.id, 'return', teammate.cookie);
    expect(await returnNotices(member.cookie, qaCase.id)).toHaveLength(1);
    expect(await returnNotices(owner.cookie, qaCase.id)).toHaveLength(0);
  });
});

describe('회차별 결과', () => {
  function reportFor(qaCaseId: string, sheetId: string, rowId: string) {
    return t.submit('bug', {
      qaCaseId,
      links: [
        { kind: 'tc', qaCaseId, sheetId, rowId, tcNumber: 'TC-01', tcName: '' },
      ],
    });
  }

  it('TC가 없으면 1차만 0으로 돌려준다', async () => {
    const qaCase = await newCase('TC 없음');
    expect((await completionOf(qaCase.id)).rounds).toEqual([
      { round: 'first', counts: NONE, bugs: [] },
    ]);
  });

  it('1차만 있으면 연결한 리포트도 1차에 넣고 작성 중은 뺀다', async () => {
    const qaCase = await newCase('1차만');
    const sheetId = randomUUID();
    const [rowId = ''] = await writeTcSheet(t.f, qaCase.id, {
      sheetId,
      columns: [FIRST_COLUMN],
      rows: [{ cells: { [FIRST]: 'fail' } }, { cells: { [FIRST]: 'pass' } }],
    });
    const bug = await reportFor(qaCase.id, sheetId, rowId);
    await t.ok('', t.f.member.cookie, {
      intent: 'draft',
      kind: 'bug',
      title: '작성 중',
      qaCaseId: qaCase.id,
    });
    expect((await completionOf(qaCase.id)).rounds).toEqual([
      {
        round: 'first',
        counts: { ...NONE, pass: 1, fail: 1 },
        bugs: [{ key: bug.key, severity: 'major' }],
      },
    ]);
  });

  it('연결 TC가 2차에서 실패한 리포트만 2차에 넣는다', async () => {
    const qaCase = await newCase('2차까지');
    const sheetId = randomUUID();
    const [passed = '', failed = ''] = await writeTcSheet(t.f, qaCase.id, {
      sheetId,
      columns: [FIRST_COLUMN, SECOND_COLUMN],
      rows: [
        { cells: { [FIRST]: 'fail', [SECOND]: 'pass' } },
        { cells: { [FIRST]: 'fail', [SECOND]: 'fail' } },
        { cells: { [FIRST]: 'pass' } },
      ],
    });
    const fixed = await reportFor(qaCase.id, sheetId, passed);
    const remaining = await reportFor(qaCase.id, sheetId, failed);
    const unlinked = await t.submit('bug', { qaCaseId: qaCase.id });
    expect((await completionOf(qaCase.id)).rounds).toEqual([
      {
        round: 'first',
        counts: { ...NONE, pass: 1, fail: 2 },
        bugs: [
          { key: fixed.key, severity: 'major' },
          { key: unlinked.key, severity: 'major' },
        ],
      },
      {
        round: 'second',
        counts: { ...NONE, pass: 1, fail: 1 },
        bugs: [{ key: remaining.key, severity: 'major' }],
      },
    ]);
  });
});
