import {
  InboxKind,
  InboxTargetType,
  type InboxList,
  type QaBugDetail,
  type QaTcWorkbook,
} from '@polaris/schema';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { type AuthApp, startAuthApp } from './support/auth-app.ts';
import { jsonRequest } from './support/json-request.ts';
import {
  BAD_REQUEST,
  callQa,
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
const REPRO_MEMO = '기기 정보가 필요함';
const REPRO_RECORD = `재현 필요 · 정보 부족 · ${REPRO_MEMO}`;
const COMMENT_BODY = '재현 경로를 확인했습니다';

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

describe('버그 리포트 상세 흐름', () => {
  it('지정, 수정, 재검증 통과와 실패 뒤 다음 회차가 오른다', async () => {
    const bug = await submitBug(f.member.cookie);
    expect(bug.status).toBe('awaiting_fix');
    expect(bug.assignee).toBeNull();

    const assigned = await callBugs(`/${bug.id}/assign`, f.teammate.cookie, {
      method: 'POST',
      body: { assigneeId: f.owner.id },
    });
    expect(assigned.status).toBe(CREATED);
    const afterAssign = (await assigned.json()) as QaBugDetail;
    expect(afterAssign.assignee?.userId).toBe(f.owner.id);
    expect(afterAssign.assignedBy?.userId).toBe(f.teammate.id);
    expect(afterAssign.status).toBe('awaiting_fix');

    const stolen = await callBugs(`/${bug.id}/start-fix`, f.member.cookie, {
      method: 'POST',
      body: {},
    });
    expect(stolen.status).toBe(FORBIDDEN);

    expect(
      (
        await callBugs(`/${bug.id}/start-fix`, f.owner.cookie, {
          method: 'POST',
          body: {},
        })
      ).status,
    ).toBe(CREATED);

    const stale = await callBugs(`/${bug.id}/start-fix`, f.owner.cookie, {
      method: 'POST',
      body: {},
    });
    expect(stale.status).toBe(CONFLICT);

    const fixed = await callBugs(`/${bug.id}/fix`, f.owner.cookie, {
      method: 'POST',
      body: { cause: '상태 누락', action: '세션에 저장' },
    });
    expect(fixed.status).toBe(CREATED);
    const afterFix = (await fixed.json()) as QaBugDetail;
    expect(afterFix.status).toBe('awaiting_reverify');
    expect(afterFix.fixRound).toBe(1);
    expect(afterFix.fixes[0]?.cause).toBe('상태 누락');

    const failMissing = await callBugs(`/${bug.id}/reverify`, f.member.cookie, {
      method: 'POST',
      body: { result: 'fail', environment: 'stg' },
    });
    expect(failMissing.status).toBe(BAD_REQUEST);

    const failed = await callBugs(`/${bug.id}/reverify`, f.member.cookie, {
      method: 'POST',
      body: { result: 'fail', environment: 'stg', memo: '아직 풀림' },
    });
    expect(failed.status).toBe(CREATED);
    const afterFail = (await failed.json()) as QaBugDetail;
    expect(afterFail.status).toBe('awaiting_fix');
    expect(afterFail.reopened).toBe(true);
    expect(afterFail.fixes[0]?.failMemo).toBe('아직 풀림');
    expect(afterFail.fixes[0]?.failEnvironment).toBe('stg');

    await callBugs(`/${bug.id}/start-fix`, f.owner.cookie, {
      method: 'POST',
      body: {},
    });
    const second = await callBugs(`/${bug.id}/fix`, f.owner.cookie, {
      method: 'POST',
      body: { cause: '재수정', action: '복원' },
    });
    expect(((await second.json()) as QaBugDetail).fixRound).toBe(2);

    const passed = await callBugs(`/${bug.id}/reverify`, f.member.cookie, {
      method: 'POST',
      body: { result: 'pass', environment: 'stg' },
    });
    expect(passed.status).toBe(CREATED);
    expect(((await passed.json()) as QaBugDetail).status).toBe('done');
  });

  it('알림 수신자와 다른 팀 접근, 작성 중 비공개를 지킨다', async () => {
    const qaCase = await createQaCase(f, f.member.cookie, {
      name: '할당 알림',
      assigneeIds: [f.teammate.id],
    });
    const bug = await submitBug(f.member.cookie, { qaCaseId: qaCase.id });
    const assignInbox = (await inboxOf(f.teammate.cookie)).items.filter(
      (item) => item.kind === InboxKind.enum.qa_bug_needs_assign,
    );
    expect(
      assignInbox.some((item) => item.target.type === InboxTargetType.QaBug),
    ).toBe(true);

    await callBugs(`/${bug.id}/assign`, f.member.cookie, {
      method: 'POST',
      body: { assigneeId: f.owner.id },
    });
    const ownerInbox = (await inboxOf(f.owner.cookie)).items.filter(
      (item) =>
        item.kind === InboxKind.enum.qa_bug_assigned &&
        item.target.type === InboxTargetType.QaBug &&
        item.target.bugReportId === bug.id,
    );
    expect(ownerInbox).toHaveLength(1);

    const selfAssign = await submitBug(f.owner.cookie);
    await callBugs(`/${selfAssign.id}/assign`, f.owner.cookie, {
      method: 'POST',
      body: { assigneeId: f.owner.id },
    });
    const selfInbox = (await inboxOf(f.owner.cookie)).items.filter(
      (item) =>
        item.kind === InboxKind.enum.qa_bug_assigned &&
        item.target.type === InboxTargetType.QaBug &&
        item.target.bugReportId === selfAssign.id,
    );
    expect(selfInbox).toHaveLength(0);

    const otherTeam = await jsonRequest(
      `${bugsUrl(f.otherWs)}/${bug.id}`,
      f.otherTeamMember.cookie,
    );
    expect(otherTeam.status).toBe(NOT_FOUND);

    const draftResponse = await callBugs('', f.member.cookie, {
      method: 'POST',
      body: { kind: 'bug', intent: 'draft', title: '초안' },
    });
    const draft = (await draftResponse.json()) as QaBugDetail;
    expect((await callBugs(`/${draft.id}`, f.teammate.cookie)).status).toBe(
      NOT_FOUND,
    );
  });

  it('재검증 통과는 연결 TC 행 결과를 성공으로 남긴다', async () => {
    const qaCase = await createQaCase(f, f.member.cookie, {
      name: 'TC 반영',
      assigneeIds: [f.member.id],
    });
    const workbookResponse = await callQa(
      f,
      `/${qaCase.id}/tc-workbook`,
      f.member.cookie,
      { method: 'POST' },
    );
    expect(workbookResponse.status).toBe(CREATED);
    const workbook = (await workbookResponse.json()) as QaTcWorkbook;
    const sheet = workbook.content.sheets[0]!;
    const row = sheet.rows[0]!;
    const bug = await submitBug(f.member.cookie, {
      qaCaseId: qaCase.id,
      links: [
        {
          kind: 'tc',
          qaCaseId: qaCase.id,
          sheetId: sheet.id,
          rowId: row.id,
        },
      ],
    });
    await callBugs(`/${bug.id}/assign`, f.member.cookie, {
      method: 'POST',
      body: { assigneeId: f.owner.id },
    });
    await callBugs(`/${bug.id}/start-fix`, f.owner.cookie, {
      method: 'POST',
      body: {},
    });
    await callBugs(`/${bug.id}/fix`, f.owner.cookie, {
      method: 'POST',
      body: { cause: '원인', action: '조치' },
    });
    const passed = await callBugs(`/${bug.id}/reverify`, f.member.cookie, {
      method: 'POST',
      body: { result: 'pass', environment: 'stg' },
    });
    expect(passed.status).toBe(CREATED);
    const saved = await callQa(f, `/${qaCase.id}/tc-workbook`, f.member.cookie);
    const next = (await saved.json()) as QaTcWorkbook;
    expect(next.content.sheets[0]?.rows[0]?.result).toBe('pass');
  });

  it('재현 필요와 기록 남기기를 남기고 담당이 아니면 거절한다', async () => {
    const bug = await submitBug(f.member.cookie);
    await callBugs(`/${bug.id}/assign`, f.member.cookie, {
      method: 'POST',
      body: { assigneeId: f.owner.id },
    });
    const stolen = await callBugs(`/${bug.id}/needs-repro`, f.member.cookie, {
      method: 'POST',
      body: { reason: 'missing_info', memo: REPRO_MEMO },
    });
    expect(stolen.status).toBe(FORBIDDEN);

    const sent = await callBugs(`/${bug.id}/needs-repro`, f.owner.cookie, {
      method: 'POST',
      body: { reason: 'missing_info', memo: REPRO_MEMO },
    });
    expect(sent.status).toBe(CREATED);
    const after = (await sent.json()) as QaBugDetail;
    expect(after.status).toBe('needs_repro');
    expect(after.activities.some((item) => item.body === REPRO_RECORD)).toBe(
      true,
    );

    const reporterInbox = (await inboxOf(f.member.cookie)).items.filter(
      (item) =>
        item.kind === InboxKind.enum.qa_bug_needs_repro &&
        item.target.type === InboxTargetType.QaBug &&
        item.target.bugReportId === bug.id,
    );
    expect(reporterInbox).toHaveLength(1);

    const commented = await callBugs(`/${bug.id}/comments`, f.teammate.cookie, {
      method: 'POST',
      body: { body: COMMENT_BODY },
    });
    expect(commented.status).toBe(CREATED);
    expect(
      ((await commented.json()) as QaBugDetail).activities.some(
        (item) => item.body === COMMENT_BODY,
      ),
    ).toBe(true);
  });
});
