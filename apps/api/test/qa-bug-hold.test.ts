import {
  InboxKind,
  InboxTargetType,
  type InboxList,
  type QaBugDetail,
  type QaBugList,
  QaBugStatus,
} from '@polaris/schema';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { type AuthApp, startAuthApp } from './support/auth-app.ts';
import { jsonRequest } from './support/json-request.ts';
import {
  BAD_REQUEST,
  createQaCase,
  CREATED,
  NOT_FOUND,
  OK,
  PROJECT_KEY,
  type QaCaseFixture,
  startQaCaseFixture,
} from './support/qa-case-fixture.ts';
import {
  startTestDatabase,
  type TestDatabase,
} from './support/test-database.ts';
import { CONTAINER_TIMEOUT_MS } from './support/timeouts.ts';

const FORBIDDEN = 403;
const CONFLICT = 409;
const HOLD = { reason: 'not_reproducible', memo: '1.4.1 빌드에서 다시 확인' };
const REPRO = { reason: 'missing_info', memo: '기기 확인' };
const DRAFT = { kind: 'bug', intent: 'draft', title: '초안' };
const HOLD_RECORD = '보류 · 재현 안 됨 · 1.4.1 빌드에서 다시 확인';
const REOPEN_RECORD = '보류한 리포트를 다시 열었습니다';

let testDb: TestDatabase;
let auth: AuthApp;
let f: QaCaseFixture;

beforeAll(async () => {
  testDb = await startTestDatabase();
  auth = await startAuthApp(testDb.databaseUrl);
  f = await startQaCaseFixture(testDb, auth);
}, CONTAINER_TIMEOUT_MS);

afterAll(async () => {
  await auth.app.close();
  await testDb.stop();
});

function bugsUrl(team = f.ws): string {
  return `${auth.baseUrl}/workspaces/${team}/projects/${PROJECT_KEY}/qa-bugs`;
}

function callBugs(
  path: string,
  cookie: string,
  init: { method?: string; body?: unknown; team?: string } = {},
): Promise<Response> {
  const { team = f.ws, ...request } = init;
  return jsonRequest(`${bugsUrl(team)}${path}`, cookie, request);
}

async function submitBug(
  cookie: string,
  extra: Record<string, unknown> = {},
): Promise<QaBugDetail> {
  const response = await callBugs('', cookie, {
    method: 'POST',
    body: {
      kind: 'bug',
      intent: 'submit',
      title: '동의 풀림',
      featureArea: '홈',
      severity: 'major',
      ...extra,
    },
  });
  expect(response.status).toBe(CREATED);
  const created = (await response.json()) as QaBugDetail;
  const detail = await callBugs(`/${created.id}`, cookie);
  expect(detail.status).toBe(OK);
  return (await detail.json()) as QaBugDetail;
}

async function inboxOf(cookie: string): Promise<InboxList> {
  const response = await jsonRequest(
    `${auth.baseUrl}/workspaces/${f.ws}/inbox?tab=open`,
    cookie,
  );
  expect(response.status).toBe(OK);
  return (await response.json()) as InboxList;
}

function post(path: string, cookie: string, body?: unknown) {
  return callBugs(path, cookie, { method: 'POST', body });
}

async function rejects(
  status: number,
  ...request: Parameters<typeof post>
): Promise<void> {
  expect((await post(...request)).status).toBe(status);
}

async function detailOf(response: Response): Promise<QaBugDetail> {
  expect(response.status).toBe(CREATED);
  return (await response.json()) as QaBugDetail;
}

/** 보고 member, 지정 teammate, 담당 owner */
async function assignedBug(): Promise<QaBugDetail> {
  const bug = await submitBug(f.member.cookie);
  return detailOf(
    await post(`/${bug.id}/assign`, f.teammate.cookie, {
      assigneeId: f.owner.id,
    }),
  );
}

async function moveTo(id: string, status: QaBugStatus) {
  if (status === QaBugStatus.enum.awaiting_fix) {
    return;
  }
  if (status === QaBugStatus.enum.needs_repro) {
    await detailOf(await post(`/${id}/needs-repro`, f.owner.cookie, REPRO));
    return;
  }
  await detailOf(await post(`/${id}/start-fix`, f.owner.cookie, {}));
  if (status === QaBugStatus.enum.fixing) {
    return;
  }
  await detailOf(
    await post(`/${id}/fix`, f.owner.cookie, { cause: '원인', action: '조치' }),
  );
  if (status === QaBugStatus.enum.done) {
    await detailOf(
      await post(`/${id}/reverify`, f.member.cookie, {
        result: 'pass',
        environment: 'stg',
      }),
    );
  }
}

async function noticeCount(
  cookie: string,
  kind: InboxKind,
  bugId: string,
): Promise<number> {
  return (await inboxOf(cookie)).items.filter(
    (item) =>
      item.kind === kind &&
      item.target.type === InboxTargetType.QaBug &&
      item.target.bugReportId === bugId,
  ).length;
}

describe('버그 리포트 보류와 재오픈', () => {
  it.each([
    'awaiting_fix',
    'needs_repro',
    'fixing',
    'awaiting_reverify',
    'done',
  ] as const)('%s에서 보류하고 다시 열면 수정 대기가 된다', async (status) => {
    const bug = await assignedBug();
    await moveTo(bug.id, status);
    const held = await detailOf(
      await post(`/${bug.id}/hold`, f.teammate.cookie, HOLD),
    );
    expect(held.status).toBe('on_hold');

    const reopened = await detailOf(
      await post(`/${bug.id}/reopen`, f.teammate.cookie),
    );
    expect(reopened.status).toBe('awaiting_fix');
    expect(reopened.reopened).toBe(true);
    expect(reopened.assignee?.userId).toBe(f.owner.id);
    expect(reopened.activities.slice(-2).map((item) => item.body)).toEqual([
      HOLD_RECORD,
      REOPEN_RECORD,
    ]);
  });

  it('지정한 사람이 아니면 보류와 재오픈을 거절한다', async () => {
    const bug = await assignedBug();
    for (const cookie of [f.member.cookie, f.owner.cookie]) {
      await rejects(FORBIDDEN, `/${bug.id}/hold`, cookie, HOLD);
    }
    await detailOf(await post(`/${bug.id}/hold`, f.teammate.cookie, HOLD));
    for (const cookie of [f.member.cookie, f.owner.cookie]) {
      await rejects(FORBIDDEN, `/${bug.id}/reopen`, cookie);
    }
  });

  it('사유와 메모가 없거나 상태가 맞지 않으면 거절한다', async () => {
    const bug = await assignedBug();
    const hold = `/${bug.id}/hold`;
    for (const body of [
      { memo: '메모' },
      { reason: 'etc', memo: '메모' },
      { reason: 'duplicate', memo: ' ' },
    ]) {
      await rejects(BAD_REQUEST, hold, f.teammate.cookie, body);
    }
    await rejects(CONFLICT, `/${bug.id}/reopen`, f.teammate.cookie);
    await detailOf(await post(hold, f.teammate.cookie, HOLD));
    await rejects(CONFLICT, hold, f.teammate.cookie, HOLD);
    await rejects(CONFLICT, `/${bug.id}/start-fix`, f.owner.cookie, {});
  });

  it('작성 중 리포트와 다른 팀 리포트는 없는 것으로 답한다', async () => {
    const draft = await detailOf(await post('', f.member.cookie, DRAFT));
    await rejects(NOT_FOUND, `/${draft.id}/hold`, f.member.cookie, HOLD);

    const bug = await assignedBug();
    const other = await jsonRequest(
      `${bugsUrl(f.otherWs)}/${bug.id}/hold`,
      f.otherTeamMember.cookie,
      { method: 'POST', body: HOLD },
    );
    expect(other.status).toBe(NOT_FOUND);
  });

  it('보류는 열림 목록에서 빠지고 보고자에게, 재오픈은 담당 개발자에게 알린다', async () => {
    const bug = await assignedBug();
    const openIds = async () => {
      const response = await callBugs('?filter=open', f.member.cookie);
      return ((await response.json()) as QaBugList).items.map(
        (item) => item.id,
      );
    };
    const { qa_bug_on_hold: onHold, qa_bug_reopened: reopened } =
      InboxKind.enum;
    await detailOf(await post(`/${bug.id}/hold`, f.teammate.cookie, HOLD));
    expect(await openIds()).not.toContain(bug.id);
    expect(await noticeCount(f.member.cookie, onHold, bug.id)).toBe(1);
    expect(await noticeCount(f.owner.cookie, onHold, bug.id)).toBe(0);
    expect(await noticeCount(f.owner.cookie, reopened, bug.id)).toBe(0);

    await detailOf(await post(`/${bug.id}/reopen`, f.teammate.cookie));
    expect(await openIds()).toContain(bug.id);
    expect(await noticeCount(f.owner.cookie, reopened, bug.id)).toBe(1);
    expect(await noticeCount(f.member.cookie, reopened, bug.id)).toBe(0);
  });

  it('지정 전에는 팀원 누구나 보류하고 다시 열면 QA 건 담당자에게 알린다', async () => {
    const qaCase = await createQaCase(f, f.member.cookie, {
      name: '지정 전 보류',
      assigneeIds: [f.owner.id],
    });
    const bug = await submitBug(f.member.cookie, { qaCaseId: qaCase.id });
    const held = await detailOf(
      await post(`/${bug.id}/hold`, f.teammate.cookie, HOLD),
    );
    expect(held.status).toBe('on_hold');
    expect(held.assignedBy).toBeNull();
    const { qa_bug_on_hold: onHold, qa_bug_needs_assign: needsAssign } =
      InboxKind.enum;
    expect(await noticeCount(f.member.cookie, onHold, bug.id)).toBe(1);

    const assignHeld = await post(`/${bug.id}/assign`, f.member.cookie, {
      assigneeId: f.owner.id,
    });
    expect(assignHeld.status).toBe(CONFLICT);

    const reopened = await detailOf(
      await post(`/${bug.id}/reopen`, f.member.cookie),
    );
    expect(reopened.status).toBe('awaiting_fix');
    expect(reopened.assignee).toBeNull();
    expect(await noticeCount(f.owner.cookie, needsAssign, bug.id)).toBe(1);
  });
});

describe('담당 바꾸기', () => {
  it.each([
    ['awaiting_fix', 'awaiting_fix'],
    ['needs_repro', 'awaiting_fix'],
    ['fixing', 'awaiting_fix'],
    ['awaiting_reverify', 'awaiting_reverify'],
  ] as const)('%s에서 바꾸면 %s가 된다', async (from, to) => {
    const bug = await assignedBug();
    await moveTo(bug.id, from);
    const next = await detailOf(
      await post(`/${bug.id}/reassign`, f.teammate.cookie, {
        assigneeId: f.member.id,
      }),
    );
    expect(next.status).toBe(to);
    expect(next.assignee?.userId).toBe(f.member.id);
    expect(next.assignedBy?.userId).toBe(f.teammate.id);
    expect(next.activities.at(-1)?.body).toContain('담당 개발자를 바꿨습니다');
    expect(
      await noticeCount(
        f.member.cookie,
        InboxKind.enum.qa_bug_assigned,
        bug.id,
      ),
    ).toBe(1);
  });

  it('지정한 사람이 아니거나 바꿀 수 없는 상태면 거절한다', async () => {
    const bug = await assignedBug();
    const path = `/${bug.id}/reassign`;
    const toMember = { assigneeId: f.member.id };
    await rejects(FORBIDDEN, path, f.owner.cookie, toMember);
    await rejects(CONFLICT, path, f.teammate.cookie, {
      assigneeId: f.owner.id,
    });
    await rejects(BAD_REQUEST, path, f.teammate.cookie, {
      assigneeId: f.otherTeamMember.id,
    });
    await detailOf(await post(`/${bug.id}/hold`, f.teammate.cookie, HOLD));
    await rejects(CONFLICT, path, f.teammate.cookie, toMember);

    const unassigned = await submitBug(f.member.cookie);
    await rejects(
      CONFLICT,
      `/${unassigned.id}/reassign`,
      f.member.cookie,
      toMember,
    );
  });
});
