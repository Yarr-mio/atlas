import {
  markdownTextOf,
  selectMarkdown,
  templateMarkdown,
} from '@polaris/doc-model';
import { DevDocCategory } from '@polaris/schema';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { type AuthApp, startAuthApp } from './support/auth-app.ts';
import { connect, denialOf, waitFor } from './support/collab-client.ts';
import { createDevDoc, freshProject } from './support/dev-doc-fixture.ts';
import {
  type QaCaseFixture,
  startQaCaseFixture,
} from './support/qa-case-fixture.ts';
import {
  startTestDatabase,
  type TestDatabase,
} from './support/test-database.ts';
import { CONTAINER_TIMEOUT_MS } from './support/timeouts.ts';

const STORE_TIMEOUT_MS = 20_000;
const ADDED = '\n추가한 줄';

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

function storedMarkdown(documentId: string) {
  return testDb.db
    .tenant(f.workspaceId)
    .documentContent.findUnique({ where: { documentId } })
    .then((row) => row?.markdown ?? null);
}

async function newHumanDocument(): Promise<string> {
  const key = await freshProject(f, 'M');
  const head = await createDevDoc(f, key, {
    branchName: 'feat/editor',
    category: DevDocCategory.enum.plan,
    title: '편집기 계획',
  });
  return head.documents.human!;
}

describe('Markdown 개발 문서 본문(W11-02)', () => {
  it(
    '새 사람용 문서는 템플릿으로 열리고, 저장하면 RDB Markdown 사본이 본문과 같다(D-1 · D-4)',
    async () => {
      const documentId = await newHumanDocument();
      const writer = await connect(auth.baseUrl, documentId, f.member.cookie);
      const template = templateMarkdown(DevDocCategory.enum.plan);
      expect(selectMarkdown(writer.doc)).toBe(template);

      const text = markdownTextOf(writer.doc);
      text.insert(text.length, ADDED);
      const saved = await waitFor(
        async () => (await storedMarkdown(documentId)) === template + ADDED,
        STORE_TIMEOUT_MS,
      );
      expect(saved).toBe(true);
      writer.close();

      const reopened = await connect(
        auth.baseUrl,
        documentId,
        f.teammate.cookie,
      );
      expect(selectMarkdown(reopened.doc)).toBe(template + ADDED);
      reopened.close();
    },
    STORE_TIMEOUT_MS,
  );

  it('다른 팀 사람은 개발 문서 본문에 연결할 수 없다(I05)', async () => {
    const documentId = await newHumanDocument();
    await expect(
      denialOf(auth.baseUrl, documentId, f.otherTeamMember.cookie),
    ).resolves.toBe('not_found');
  });
});
