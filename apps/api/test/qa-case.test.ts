import { QaCaseStatus, type QaCase } from '@polaris/schema';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { type AuthApp, startAuthApp } from './support/auth-app.ts';
import {
  BAD_REQUEST,
  callQa,
  createProject,
  createQaCase,
  NOT_FOUND,
  OK,
  type QaCaseFixture,
  startQaCaseFixture,
  uniqueProjectKey,
} from './support/qa-case-fixture.ts';
import {
  startTestDatabase,
  type TestDatabase,
} from './support/test-database.ts';
import { CONTAINER_TIMEOUT_MS } from './support/timeouts.ts';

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

describe('QA 건 만들기', () => {
  it('만들면 번호가 1부터 붙고 만든 사람은 세션 사용자다', async () => {
    const key = uniqueProjectKey('N');
    await createProject(f, key, '번호');
    const first = await createQaCase(
      f,
      f.member.cookie,
      {
        name: '로그인 흐름',
        assigneeIds: [f.member.id],
        createdBy: f.teammate.id,
      },
      key,
    );
    expect(first).toMatchObject({
      seq: 1,
      key: 'QA-1',
      name: '로그인 흐름',
      scale: 'full',
      status: QaCaseStatus.enum.preparing,
      createdBy: { userId: f.member.id },
    });

    const second = await createQaCase(
      f,
      f.member.cookie,
      {
        name: '초대 수락',
        assigneeIds: [f.member.id, f.teammate.id],
        scale: 'light',
        dueOn: '2026-12-10',
        build: '1.4.0 (412)',
        refs: ['feat/save-posting'],
      },
      key,
    );
    expect(second.seq).toBe(2);
    expect(second.key).toBe('QA-2');
    expect(second.dueOn).toBe('2026-12-10');
  });

  it('담당자 0명이면 400', async () => {
    const response = await callQa(f, '', f.member.cookie, {
      method: 'POST',
      body: { name: '담당 없음', assigneeIds: [] },
    });
    expect(response.status).toBe(BAD_REQUEST);
    expect(await response.json()).toMatchObject({ code: 'request.invalid' });
  });

  it('같은 팀 멤버가 아닌 담당자는 거절한다', async () => {
    const otherTeam = await callQa(f, '', f.member.cookie, {
      method: 'POST',
      body: { name: '다른 팀', assigneeIds: [f.otherTeamMember.id] },
    });
    expect(otherTeam.status).toBe(BAD_REQUEST);
    expect(await otherTeam.json()).toMatchObject({
      code: 'qa.assignee_not_member',
    });

    const stranger = await callQa(f, '', f.member.cookie, {
      method: 'POST',
      body: { name: '외부인', assigneeIds: [f.outsider.id] },
    });
    expect(stranger.status).toBe(BAD_REQUEST);
    expect(await stranger.json()).toMatchObject({
      code: 'qa.assignee_not_member',
    });
  });
});

describe('QA 건 조회 · 수정', () => {
  it('목록은 상태 · 담당자 필터로 걸러낸다', async () => {
    const preparing = await createQaCase(f, f.member.cookie, {
      name: '준비 건',
      assigneeIds: [f.member.id],
    });
    const testing = await createQaCase(f, f.member.cookie, {
      name: '테스트 건',
      assigneeIds: [f.teammate.id],
    });
    await callQa(f, `/${testing.id}`, f.member.cookie, {
      method: 'PATCH',
      body: { status: QaCaseStatus.enum.first_test },
    });

    const byStatus = (await (
      await callQa(
        f,
        `?status=${QaCaseStatus.enum.first_test}`,
        f.member.cookie,
      )
    ).json()) as { items: QaCase[] };
    expect(byStatus.items.map((item) => item.id)).toContain(testing.id);
    expect(byStatus.items.map((item) => item.id)).not.toContain(preparing.id);

    const byAssignee = (await (
      await callQa(f, `?assigneeId=${f.teammate.id}`, f.member.cookie)
    ).json()) as { items: QaCase[] };
    expect(byAssignee.items.map((item) => item.id)).toContain(testing.id);
    expect(byAssignee.items.map((item) => item.id)).not.toContain(preparing.id);
  });

  it('seq로 상세를 읽는다', async () => {
    const created = await createQaCase(f, f.member.cookie, {
      name: '번호 조회',
      assigneeIds: [f.member.id],
    });
    const response = await callQa(f, `/by-seq/${created.seq}`, f.member.cookie);
    expect(response.status).toBe(OK);
    expect(await response.json()).toMatchObject({
      id: created.id,
      seq: created.seq,
      key: created.key,
      name: '번호 조회',
    });
  });

  it('없는 seq는 404, 범위 밖 seq는 400', async () => {
    const missing = await callQa(f, '/by-seq/9999', f.member.cookie);
    expect(missing.status).toBe(NOT_FOUND);
    expect(await missing.json()).toMatchObject({ code: 'request.not_found' });

    for (const seq of ['0', '1.5', 'abc', '2147483648']) {
      const invalid = await callQa(f, `/by-seq/${seq}`, f.member.cookie);
      expect(invalid.status).toBe(BAD_REQUEST);
      expect(await invalid.json()).toMatchObject({ code: 'request.invalid' });
    }
  });

  it('수정에서 assigneeIds를 보내면 바꾸고, 빼면 기존 담당자를 유지한다', async () => {
    const created = await createQaCase(f, f.member.cookie, {
      name: '담당 교체',
      assigneeIds: [f.member.id],
    });

    const renamed = await callQa(f, `/${created.id}`, f.member.cookie, {
      method: 'PATCH',
      body: { name: '이름만 변경' },
    });
    expect(renamed.status).toBe(OK);
    expect(await renamed.json()).toMatchObject({
      name: '이름만 변경',
      assignees: [{ userId: f.member.id }],
    });

    const replaced = await callQa(f, `/${created.id}`, f.member.cookie, {
      method: 'PATCH',
      body: { assigneeIds: [f.teammate.id] },
    });
    expect(replaced.status).toBe(OK);
    const body = (await replaced.json()) as QaCase;
    expect(body.assignees.map((person) => person.userId)).toEqual([
      f.teammate.id,
    ]);
  });
});
