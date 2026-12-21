import { markdownTextOf } from '@polaris/doc-model';
import {
  DevDocCategory,
  type DevDocBacklinkList,
  type DevDocExternalLink,
  type DevDocExternalLinkList,
  type DevDocHead,
} from '@polaris/schema';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { DevDocLinkRenameService } from '@/modules/dev-doc/dev-doc-link-rename.service.ts';
import { type AuthApp, startAuthApp } from './support/auth-app.ts';
import { connect, waitFor } from './support/collab-client.ts';
import {
  addRepository,
  callProject,
  createDevDoc,
  freshProject,
} from './support/dev-doc-fixture.ts';
import {
  BAD_REQUEST,
  CREATED,
  NOT_FOUND,
  OK,
  type QaCaseFixture,
  startQaCaseFixture,
} from './support/qa-case-fixture.ts';
import {
  startTestDatabase,
  type TestDatabase,
} from './support/test-database.ts';
import { CONTAINER_TIMEOUT_MS } from './support/timeouts.ts';

const STORE_TIMEOUT_MS = 20_000;
const NO_CONTENT = 204;
const RENAMED = '2026-12-23-새-이름';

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

const tenant = () => testDb.db.tenant(f.workspaceId);

/** 웹 · MCP가 만들 AI용 버전을 테스트에서 바로 만든다 */
async function agentVersion(head: DevDocHead): Promise<string> {
  const doc = await tenant().devDoc.findUniqueOrThrow({
    where: { id: head.id },
    select: { projectId: true },
  });
  const row = await tenant().document.create({
    data: {
      workspaceId: f.workspaceId,
      projectId: doc.projectId,
      type: 'dev_doc',
      title: head.title,
      devDocId: head.id,
      variant: 'agent',
    },
  });
  return row.id;
}

async function append(documentId: string, markdown: string): Promise<void> {
  const client = await connect(auth.baseUrl, documentId, f.member.cookie);
  const text = markdownTextOf(client.doc);
  text.insert(text.length, markdown);
  await waitFor(async () => {
    const row = await tenant().documentContent.findUnique({
      where: { documentId },
      select: { markdown: true },
    });
    return row?.markdown?.endsWith(markdown) === true;
  }, STORE_TIMEOUT_MS);
  client.close();
}

function storedMarkdown(documentId: string) {
  return tenant()
    .documentContent.findUnique({ where: { documentId } })
    .then((row) => row?.markdown ?? '');
}

async function backlinks(
  key: string,
  devDocId: string,
  cookie = f.member.cookie,
): Promise<Response> {
  return callProject(f, `${key}/dev-docs/${devDocId}/backlinks`, cookie);
}

describe('위키링크 투영 · 백링크(D-5 · S-2)', () => {
  it(
    '두 버전의 링크를 문서 하나로 합쳐 백링크에 보이고, 이름이 바뀌면 두 버전 링크를 고친다',
    async () => {
      const key = await freshProject(f, 'L');
      const target = await createDevDoc(f, key, {
        branchName: 'feat/links',
        category: DevDocCategory.enum.design,
        title: '대상 분석',
      });
      const source = await createDevDoc(f, key, {
        branchName: 'feat/links',
        category: DevDocCategory.enum.plan,
        title: '출발 계획',
      });
      const human = source.documents.human!;
      const agent = await agentVersion(source);
      await append(human, `\n[[${target.fileName}]] [[없는 문서]]`);
      await append(agent, `\n에이전트 기록 [[${target.fileName}#배경|배경]]`);

      const response = await backlinks(key, target.id);
      expect(response.status).toBe(OK);
      const list = (await response.json()) as DevDocBacklinkList;
      expect(list.items).toEqual([
        {
          devDocId: source.id,
          title: '출발 계획',
          fileName: source.fileName,
          variants: ['human', 'agent'],
        },
      ]);
      const own = (await (
        await backlinks(key, source.id)
      ).json()) as DevDocBacklinkList;
      expect(own.items).toEqual([]);

      const { projectId } = await tenant().devDoc.findUniqueOrThrow({
        where: { id: target.id },
        select: { projectId: true },
      });
      const fixed = await auth.app.get(DevDocLinkRenameService).rewrite({
        workspaceId: f.workspaceId,
        projectId,
        userId: f.member.id,
        from: target.fileName,
        to: RENAMED,
      });
      expect(fixed).toBe(2);
      expect(await storedMarkdown(human)).toContain(
        `[[${RENAMED}]] [[없는 문서]]`,
      );
      expect(await storedMarkdown(agent)).toContain(`[[${RENAMED}#배경|배경]]`);
      const projected = await tenant().devDocLink.findMany({
        where: { sourceDocumentId: { in: [human, agent] } },
        select: { targetName: true },
      });
      expect(projected.map((row) => row.targetName).sort()).toEqual([
        RENAMED,
        RENAMED,
        '없는 문서',
      ]);
    },
    STORE_TIMEOUT_MS * 3,
  );

  it('다른 팀 사람은 백링크를 볼 수 없다(404)', async () => {
    const key = await freshProject(f, 'T');
    const doc = await createDevDoc(f, key, {
      branchName: 'feat/t',
      category: DevDocCategory.enum.plan,
      title: '팀 문서',
    });
    expect(
      (await backlinks(key, doc.id, f.otherTeamMember.cookie)).status,
    ).toBe(NOT_FOUND);
  });
});

describe('PR · 이슈 연결(D-6 1단계)', () => {
  it('URL을 읽어 저장하고, 문서 레포와 다르면 경고하며, 같은 URL은 한 번만 둔다', async () => {
    const key = await freshProject(f, 'X');
    await addRepository(f, key, { fullName: 'org/web', alias: 'FE' });
    const doc = await createDevDoc(f, key, {
      branchName: 'feat/x',
      category: DevDocCategory.enum.work_log,
      title: '작업 정리',
    });
    const path = `${key}/dev-docs/${doc.id}/external-links`;
    const add = (url: string) =>
      callProject(f, path, f.member.cookie, { method: 'POST', body: { url } });

    const same = await add('https://github.com/Org/Web/pull/42/files');
    expect(same.status).toBe(CREATED);
    expect(await same.json()).toMatchObject({
      kind: 'github_pr',
      url: 'https://github.com/org/web/pull/42',
      repository: 'org/web',
      number: 42,
      title: 'org/web#42',
      otherRepository: false,
    });
    const other = (await (
      await add('https://github.com/org/api/issues/7')
    ).json()) as DevDocExternalLink;
    expect(other).toMatchObject({
      kind: 'github_issue',
      otherRepository: true,
    });
    await add('https://github.com/org/web/pull/42');
    expect((await add('https://gitlab.com/org/web/pull/1')).status).toBe(
      BAD_REQUEST,
    );

    const listed = (await (
      await callProject(f, path, f.member.cookie)
    ).json()) as DevDocExternalLinkList;
    expect(listed.items.map((link) => link.title)).toEqual([
      'org/web#42',
      'org/api#7',
    ]);
    expect((await callProject(f, path, f.otherTeamMember.cookie)).status).toBe(
      NOT_FOUND,
    );

    const removed = await callProject(
      f,
      `${path}/${other.id}`,
      f.member.cookie,
      {
        method: 'DELETE',
      },
    );
    expect(removed.status).toBe(NO_CONTENT);
    const after = (await (
      await callProject(f, path, f.member.cookie)
    ).json()) as DevDocExternalLinkList;
    expect(after.items).toHaveLength(1);
  });
});
