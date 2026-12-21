import {
  markdownH2Titles,
  markdownTextOf,
  templateMarkdown,
} from '@polaris/doc-model';
import {
  DevDocCategory,
  type DevDocHead,
  type DevDocHistory,
  SearchHitType,
  type SectionChange,
} from '@polaris/schema';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { type AuthApp, startAuthApp } from './support/auth-app.ts';
import { connect, waitFor } from './support/collab-client.ts';
import { jsonRequest } from './support/json-request.ts';
import {
  callProject,
  createDevDoc,
  freshProject,
} from './support/dev-doc-fixture.ts';
import {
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
const NEW_SECTION = '\n## 새 절\n새 내용\n';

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

interface PlanDoc {
  key: string;
  head: DevDocHead;
}

async function newPlanDoc(title = '편집기 계획'): Promise<PlanDoc> {
  const key = await freshProject(f, 'H');
  const head = await createDevDoc(f, key, {
    branchName: 'feat/history',
    category: DevDocCategory.enum.plan,
    title,
  });
  return { key, head };
}

async function readHistory(
  { key, head }: PlanDoc,
  cookie = f.member.cookie,
): Promise<DevDocHistory> {
  const response = await callProject(
    f,
    `${key}/dev-docs/${head.id}/history`,
    cookie,
  );
  expect(response.status).toBe(OK);
  return (await response.json()) as DevDocHistory;
}

/** 사람용 본문을 열어 고치고 저장될 때까지 둔다 */
async function editHuman(doc: PlanDoc, edit: (text: string) => string) {
  const documentId = doc.head.documents.human!;
  const writer = await connect(auth.baseUrl, documentId, f.member.cookie);
  const text = markdownTextOf(writer.doc);
  const next = edit(text.toJSON());
  writer.doc.transact(() => {
    text.delete(0, text.length);
    text.insert(0, next);
  });
  await waitFor(async () => {
    const row = await testDb.db
      .tenant(f.workspaceId)
      .documentContent.findUnique({ where: { documentId } });
    return row?.markdown === next;
  }, STORE_TIMEOUT_MS);
  writer.close();
  return next;
}

function sectionsOf(history: DevDocHistory): SectionChange[] {
  return history.items.flatMap((entry) => entry.sections);
}

describe('L2 변경 이력 · 이력 탭 API (W11-06)', () => {
  it(
    '서버가 채운 템플릿은 시작점이라 이력이 없고, 사람이 고친 저장은 작성자 · 바뀐 절로 남는다',
    async () => {
      const doc = await newPlanDoc();
      const template = templateMarkdown(DevDocCategory.enum.plan);
      const [first] = markdownH2Titles(template);
      const opened = await connect(
        auth.baseUrl,
        doc.head.documents.human!,
        f.member.cookie,
      );
      opened.close();
      expect((await readHistory(doc)).items).toEqual([]);

      await editHuman(
        doc,
        (markdown) =>
          markdown.replace(`## ${first}\n`, `## ${first}\n고친 줄\n`) +
          NEW_SECTION,
      );
      const history = await waitFor(async () => {
        const read = await readHistory(doc);
        return sectionsOf(read).length >= 2 ? read : null;
      }, STORE_TIMEOUT_MS);
      expect(sectionsOf(history)).toEqual(
        expect.arrayContaining([
          { title: first, kind: 'updated' },
          { title: '새 절', kind: 'added' },
        ]),
      );
      for (const entry of history.items) {
        expect(entry.variant).toBe('human');
        expect(
          entry.actors.map(({ userId, via }) => ({ userId, via })),
        ).toEqual([{ userId: f.member.id, via: null }]);
      }
    },
    STORE_TIMEOUT_MS * 2,
  );

  it(
    'AI용 본문 저장은 AI용으로 구분하고, 처음 저장은 모든 절이 추가다',
    async () => {
      const doc = await newPlanDoc('AI용 계획');
      const tenant = testDb.db.tenant(f.workspaceId);
      const agent = await tenant.document.create({
        data: {
          workspaceId: f.workspaceId,
          projectId: (
            await tenant.devDoc.findUniqueOrThrow({
              where: { id: doc.head.id },
            })
          ).projectId,
          type: 'dev_doc',
          devDocId: doc.head.id,
          variant: 'agent',
        },
      });
      const writer = await connect(auth.baseUrl, agent.id, f.teammate.cookie);
      markdownTextOf(writer.doc).insert(0, '## 제약\n- 하나\n');
      const history = await waitFor(async () => {
        const read = await readHistory(doc);
        return read.items.length > 0 ? read : null;
      }, STORE_TIMEOUT_MS);
      writer.close();
      expect(history.items).toEqual([
        expect.objectContaining({
          variant: 'agent',
          actors: [expect.objectContaining({ userId: f.teammate.id })],
          sections: [{ title: '제약', kind: 'added' }],
        }),
      ]);
    },
    STORE_TIMEOUT_MS * 2,
  );

  it('다른 팀 사람 · 없는 문서는 이력을 읽을 수 없다(404)', async () => {
    const doc = await newPlanDoc('남의 계획');
    const outside = await callProject(
      f,
      `${doc.key}/dev-docs/${doc.head.id}/history`,
      f.otherTeamMember.cookie,
      { team: f.otherWs },
    );
    expect(outside.status).toBe(NOT_FOUND);
    const missing = await callProject(
      f,
      `${doc.key}/dev-docs/${crypto.randomUUID()}/history`,
      f.member.cookie,
    );
    expect(missing.status).toBe(NOT_FOUND);
  });
});

describe('Markdown 내보내기 (D-11 · D-3)', () => {
  it(
    '고른 본문 앞에 속성 frontmatter를 붙이고, 없는 본문은 404',
    async () => {
      const doc = await newPlanDoc('내보낼 계획');
      const patched = await callProject(
        f,
        `${doc.key}/dev-docs/${doc.head.id}/properties`,
        f.member.cookie,
        { method: 'PATCH', body: { status: 'in_progress', tags: ['인증'] } },
      );
      expect(patched.status).toBe(OK);
      const body = await editHuman(doc, (markdown) => markdown + NEW_SECTION);

      const response = await callProject(
        f,
        `${doc.key}/dev-docs/${doc.head.id}/export?variant=human`,
        f.member.cookie,
      );
      expect(response.status).toBe(OK);
      const exported = (await response.json()) as {
        fileName: string;
        markdown: string;
      };
      expect(exported.fileName).toBe(`${doc.head.fileName}.md`);
      expect(exported.markdown).toBe(
        [
          '---',
          `project: "${doc.key}"`,
          'repository: null',
          'branch: "feat/history"',
          'category: "plan"',
          `date: "${doc.head.date}"`,
          'status: "in_progress"',
          'tags: ["인증"]',
          '---',
          body,
        ].join('\n'),
      );

      const agent = await callProject(
        f,
        `${doc.key}/dev-docs/${doc.head.id}/export?variant=agent`,
        f.member.cookie,
      );
      expect(agent.status).toBe(NOT_FOUND);
    },
    STORE_TIMEOUT_MS * 2,
  );
});

describe('⌘K 검색에 개발 문서 (W11-06)', () => {
  async function search(q: string) {
    const params = new URLSearchParams({ q });
    const response = await jsonRequest(
      `${auth.baseUrl}/workspaces/${f.ws}/search?${params.toString()}`,
      f.member.cookie,
    );
    expect(response.status).toBe(OK);
    return (await response.json()) as {
      current: unknown[];
      others: {
        type: string;
        devDocId?: string;
        project?: { key: string };
      }[];
    };
  }

  it(
    '제목 · 파일명 · 본문 Markdown으로 찾고, 다른 팀 개발 문서는 섞이지 않는다',
    async () => {
      const doc = await newPlanDoc('결제 재시도 계획');
      await editHuman(doc, (markdown) => `${markdown}\n멱등키 정책\n`);
      const outsideKey = 'ATLAS';
      const outside = await callProject(
        f,
        `${outsideKey}/dev-docs`,
        f.otherTeamMember.cookie,
        {
          team: f.otherWs,
          method: 'POST',
          body: {
            branchName: 'feat/pay',
            category: 'plan',
            title: '결제 재시도 계획',
          },
        },
      );
      expect(outside.status).toBe(CREATED);

      const devDocHits = async (q: string) =>
        (await search(q)).others.filter(
          (hit) => hit.type === SearchHitType.enum.dev_doc,
        );
      const [hit, ...rest] = await devDocHits('결제 재시도');
      expect(rest).toEqual([]);
      expect(hit).toMatchObject({
        type: SearchHitType.enum.dev_doc,
        project: { key: doc.key },
        devDocId: doc.head.id,
        title: '결제 재시도 계획',
        fileName: doc.head.fileName,
      });
      expect((await devDocHits('멱등키')).map((hit) => hit.devDocId)).toEqual([
        doc.head.id,
      ]);
      expect(
        (await devDocHits(doc.head.fileName)).map((hit) => hit.devDocId),
      ).toEqual([doc.head.id]);
    },
    STORE_TIMEOUT_MS * 2,
  );
});
