import { QaCaseStatus, type LinkTargetRef, type QaCase } from '@polaris/schema';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { type AuthApp, startAuthApp } from './support/auth-app.ts';
import {
  BAD_REQUEST,
  callQa,
  createQaCase,
  NOT_FOUND,
  OK,
  OTHER_PROJECT_KEY,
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

async function projectIdOf(workspaceId: string, key: string): Promise<string> {
  const project = await testDb.db.tenant(workspaceId).project.findFirst({
    where: { key },
    select: { id: true },
  });
  if (!project) {
    throw new Error(`프로젝트 ${key}가 없다`);
  }
  return project.id;
}

async function planningItem(
  workspaceId: string,
  projectKey: string,
  label: string,
): Promise<LinkTargetRef & { label: string; code: string }> {
  const tenant = testDb.db.tenant(workspaceId);
  const projectId = await projectIdOf(workspaceId, projectKey);
  const document = await tenant.document.create({
    data: { workspaceId, projectId, type: 'prd' },
  });
  const itemKey = randomUUID();
  await tenant.anchor.create({
    data: {
      workspaceId,
      documentId: document.id,
      itemKey,
      kind: 'requirement',
      label,
      code: 'FR-01',
      contentHash: 'hash',
    },
  });
  return { documentId: document.id, itemKey, label, code: 'FR-01' };
}

describe('QA 건 테스트 대상', () => {
  it('같은 프로젝트 대상을 저장하고 목록과 상세가 돌려주며 refs와 나눈다', async () => {
    const target = await planningItem(f.workspaceId, PROJECT_KEY, '로그인');
    const created = await createQaCase(f, f.member.cookie, {
      name: '대상 저장',
      assigneeIds: [f.member.id],
      refs: ['feat/login'],
      targets: [{ documentId: target.documentId, itemKey: target.itemKey }],
    });
    expect(created.refs).toEqual(['feat/login']);
    expect(created.targets).toEqual([
      expect.objectContaining({
        documentId: target.documentId,
        itemKey: target.itemKey,
        label: '로그인',
        code: 'FR-01',
      }),
    ]);

    const listed = (await (await callQa(f, '', f.member.cookie)).json()) as {
      items: QaCase[];
    };
    expect(
      listed.items.find((item) => item.id === created.id)?.targets,
    ).toEqual(created.targets);

    const detail = await callQa(f, `/${created.id}`, f.member.cookie);
    expect(detail.status).toBe(OK);
    expect(((await detail.json()) as QaCase).targets).toEqual(created.targets);
  });

  it('대상 없이 만들고 수정으로 비울 수 있다', async () => {
    const target = await planningItem(f.workspaceId, PROJECT_KEY, '회원가입');
    const created = await createQaCase(f, f.member.cookie, {
      name: '대상 없음',
      assigneeIds: [f.member.id],
    });
    expect(created.targets).toEqual([]);

    const attached = await callQa(f, `/${created.id}`, f.member.cookie, {
      method: 'PATCH',
      body: {
        targets: [{ documentId: target.documentId, itemKey: target.itemKey }],
      },
    });
    expect(attached.status).toBe(OK);
    expect(((await attached.json()) as QaCase).targets).toHaveLength(1);

    const cleared = await callQa(f, `/${created.id}`, f.member.cookie, {
      method: 'PATCH',
      body: { targets: [] },
    });
    expect(cleared.status).toBe(OK);
    expect(((await cleared.json()) as QaCase).targets).toEqual([]);
  });

  it('다른 프로젝트와 다른 팀 대상은 거절한다', async () => {
    const otherProject = await planningItem(
      f.workspaceId,
      OTHER_PROJECT_KEY,
      '다른 프로젝트',
    );
    const otherTeamWorkspace = await testDb.db.global.workspace.findFirst({
      where: { slug: f.otherWs },
      select: { id: true },
    });
    if (!otherTeamWorkspace) {
      throw new Error('다른 팀이 없다');
    }
    const otherTeam = await planningItem(
      otherTeamWorkspace.id,
      PROJECT_KEY,
      '다른 팀',
    );

    const crossProject = await callQa(f, '', f.member.cookie, {
      method: 'POST',
      body: {
        name: '다른 프로젝트 대상',
        assigneeIds: [f.member.id],
        targets: [
          {
            documentId: otherProject.documentId,
            itemKey: otherProject.itemKey,
          },
        ],
      },
    });
    expect(crossProject.status).toBe(BAD_REQUEST);
    expect(await crossProject.json()).toMatchObject({
      code: 'qa.target_invalid',
    });

    const crossTeam = await callQa(f, '', f.member.cookie, {
      method: 'POST',
      body: {
        name: '다른 팀 대상',
        assigneeIds: [f.member.id],
        targets: [
          { documentId: otherTeam.documentId, itemKey: otherTeam.itemKey },
        ],
      },
    });
    expect(crossTeam.status).toBe(BAD_REQUEST);
    expect(await crossTeam.json()).toMatchObject({
      code: 'qa.target_invalid',
    });
  });
});

describe('QA 건 상태 변경 권한', () => {
  it('담당자와 지정자는 바꾸고 그 외 qa.edit 팀원은 거절한다', async () => {
    const created = await createQaCase(f, f.member.cookie, {
      name: '상태 제한',
      assigneeIds: [f.teammate.id],
    });

    const byCreator = await callQa(f, `/${created.id}`, f.member.cookie, {
      method: 'PATCH',
      body: { status: QaCaseStatus.enum.in_progress },
    });
    expect(byCreator.status).toBe(OK);

    const byAssignee = await callQa(f, `/${created.id}`, f.teammate.cookie, {
      method: 'PATCH',
      body: { status: QaCaseStatus.enum.first_test },
    });
    expect(byAssignee.status).toBe(OK);

    const byOwner = await callQa(f, `/${created.id}`, f.owner.cookie, {
      method: 'PATCH',
      body: { status: QaCaseStatus.enum.done },
    });
    expect(byOwner.status).toBe(FORBIDDEN);
    expect(await byOwner.json()).toMatchObject({
      code: 'qa.status_forbidden',
    });

    const rename = await callQa(f, `/${created.id}`, f.owner.cookie, {
      method: 'PATCH',
      body: { name: '이름만 변경' },
    });
    expect(rename.status).toBe(OK);
  });

  it('다른 팀과 팀원이 아니면 상태 변경도 404', async () => {
    const created = await createQaCase(f, f.member.cookie, {
      name: '상태 격리',
      assigneeIds: [f.member.id],
    });
    const otherTeam = await callQa(
      f,
      `/${created.id}`,
      f.otherTeamMember.cookie,
      {
        method: 'PATCH',
        body: { status: QaCaseStatus.enum.done },
        projectKey: PROJECT_KEY,
      },
    );
    expect(otherTeam.status).toBe(NOT_FOUND);

    const outsider = await callQa(f, `/${created.id}`, f.outsider.cookie, {
      method: 'PATCH',
      body: { status: QaCaseStatus.enum.done },
    });
    expect(outsider.status).toBe(NOT_FOUND);
  });
});
