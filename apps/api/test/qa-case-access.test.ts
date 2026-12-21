import { QaCaseStatus, SseEntity, SseOp, type QaCase } from '@polaris/schema';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { RealtimeBus } from '@/infra/realtime/index.ts';
import { type AuthApp, startAuthApp } from './support/auth-app.ts';
import { jsonRequest } from './support/json-request.ts';
import {
  callQa,
  createProject,
  createQaCase,
  CREATED,
  NO_CONTENT,
  NOT_FOUND,
  OK,
  OTHER_PROJECT_KEY,
  PROJECT_KEY,
  type QaCaseFixture,
  qaCasesUrl,
  startQaCaseFixture,
  uniqueProjectKey,
} from './support/qa-case-fixture.ts';
import { addMember, signedInUser } from './support/signed-in-user.ts';
import {
  startTestDatabase,
  type TestDatabase,
} from './support/test-database.ts';
import { CONTAINER_TIMEOUT_MS } from './support/timeouts.ts';

const CONCURRENT = 8;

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

describe('격리 · 권한', () => {
  it('다른 프로젝트 · 다른 워크스페이스 · 팀원이 아니면 404', async () => {
    const created = await createQaCase(f, f.member.cookie, {
      name: '격리',
      assigneeIds: [f.member.id],
    });

    expect(
      (
        await callQa(f, `/${created.id}`, f.member.cookie, {
          projectKey: OTHER_PROJECT_KEY,
        })
      ).status,
    ).toBe(NOT_FOUND);

    expect(
      (
        await callQa(f, `/by-seq/${created.seq}`, f.member.cookie, {
          projectKey: OTHER_PROJECT_KEY,
        })
      ).status,
    ).toBe(NOT_FOUND);

    const otherTeam = await jsonRequest(
      `${qaCasesUrl(f, PROJECT_KEY, f.otherWs)}/${created.id}`,
      f.otherTeamMember.cookie,
    );
    expect(otherTeam.status).toBe(NOT_FOUND);

    const otherTeamBySeq = await jsonRequest(
      `${qaCasesUrl(f, PROJECT_KEY, f.otherWs)}/by-seq/${created.seq}`,
      f.otherTeamMember.cookie,
    );
    expect(otherTeamBySeq.status).toBe(NOT_FOUND);

    const outsiderCalls = await Promise.all([
      callQa(f, '', f.outsider.cookie),
      callQa(f, '', f.outsider.cookie, {
        method: 'POST',
        body: { name: '침입', assigneeIds: [f.outsider.id] },
      }),
      callQa(f, `/${created.id}`, f.outsider.cookie),
      callQa(f, `/by-seq/${created.seq}`, f.outsider.cookie),
      callQa(f, `/${created.id}`, f.outsider.cookie, {
        method: 'PATCH',
        body: { name: '탈취' },
      }),
    ]);
    for (const response of outsiderCalls) {
      expect(response.status).toBe(NOT_FOUND);
      expect(await response.json()).toMatchObject({
        code: 'request.not_found',
      });
    }
  });

  it('지운 프로젝트의 QA 건은 404', async () => {
    const key = uniqueProjectKey('D');
    await createProject(f, key, '지울 프로젝트');
    const created = await createQaCase(
      f,
      f.member.cookie,
      { name: '곧 가려짐', assigneeIds: [f.member.id] },
      key,
    );
    const removed = await jsonRequest(
      `${auth.baseUrl}/workspaces/${f.ws}/projects/${key}`,
      f.owner.cookie,
      { method: 'DELETE' },
    );
    expect(removed.status).toBe(NO_CONTENT);
    expect(
      (await callQa(f, `/${created.id}`, f.member.cookie, { projectKey: key }))
        .status,
    ).toBe(NOT_FOUND);
  });
});

describe('담당자 · 동시 생성 · 실시간', () => {
  it('담당자로 지정된 팀원을 내보내도 성공하고 담당자 목록에서 빠진다', async () => {
    const leaving = await signedInUser(testDb, auth);
    await addMember(testDb, f.workspaceId, leaving.id);
    const created = await createQaCase(f, f.member.cookie, {
      name: '내보내기',
      assigneeIds: [f.member.id, leaving.id],
    });

    const removed = await jsonRequest(
      `${auth.baseUrl}/workspaces/${f.ws}/members/${leaving.id}`,
      f.owner.cookie,
      { method: 'DELETE' },
    );
    expect(removed.status).toBe(NO_CONTENT);

    const detail = await callQa(f, `/${created.id}`, f.member.cookie);
    expect(detail.status).toBe(OK);
    const body = (await detail.json()) as QaCase;
    expect(body.assignees.map((person) => person.userId)).toEqual([
      f.member.id,
    ]);
  });

  it('동시에 여러 건을 만들어도 번호가 겹치지 않는다', async () => {
    const key = uniqueProjectKey('C');
    await createProject(f, key, '동시 생성');
    const responses = await Promise.all(
      Array.from({ length: CONCURRENT }, (_, index) =>
        callQa(f, '', f.member.cookie, {
          method: 'POST',
          body: { name: `동시 ${index}`, assigneeIds: [f.member.id] },
          projectKey: key,
        }),
      ),
    );
    for (const response of responses) {
      expect(response.status).toBe(CREATED);
    }
    const created = await Promise.all(
      responses.map(async (response) => (await response.json()) as QaCase),
    );
    const seqs = created.map((item) => item.seq).sort((a, b) => a - b);
    expect(seqs).toEqual(
      Array.from({ length: CONCURRENT }, (_, index) => index + 1),
    );
  });

  it('생성 · 수정 뒤 RealtimeBus.publish를 호출한다', async () => {
    const publish = vi.spyOn(auth.app.get(RealtimeBus), 'publish');
    const created = await createQaCase(f, f.member.cookie, {
      name: '실시간',
      assigneeIds: [f.member.id],
    });
    expect(publish).toHaveBeenCalledWith(
      f.workspaceId,
      expect.objectContaining({
        entity: SseEntity.enum.qa_case,
        op: SseOp.enum.created,
        id: created.id,
      }),
    );

    publish.mockClear();
    const updated = await callQa(f, `/${created.id}`, f.member.cookie, {
      method: 'PATCH',
      body: { status: QaCaseStatus.enum.first_test },
    });
    expect(updated.status).toBe(OK);
    expect(publish).toHaveBeenCalledWith(
      f.workspaceId,
      expect.objectContaining({
        entity: SseEntity.enum.qa_case,
        op: SseOp.enum.updated,
        id: created.id,
      }),
    );
    publish.mockRestore();
  });
});
