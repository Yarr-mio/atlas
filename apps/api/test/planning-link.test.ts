import { addPolicyTable, deletePrdRow, selectLinks } from '@polaris/doc-model';
import { ErrorCode } from '@polaris/schema';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { type AuthApp, startAuthApp } from './support/auth-app.ts';
import { connect, waitFor } from './support/collab-client.ts';
import { newDoc, STORE_TIMEOUT_MS } from './support/dev-doc-body.ts';
import { problemOf } from './support/dev-doc-fixture.ts';
import {
  callPlanningLinks,
  devLinks,
  linkDevDoc,
  planningDraft,
  planningLinks,
  projectWithFr,
} from './support/dev-link-fixture.ts';
import {
  BAD_REQUEST,
  NO_CONTENT,
  NOT_FOUND,
  type QaCaseFixture,
  startQaCaseFixture,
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

const tenant = () => testDb.db.tenant(f.workspaceId);

describe('개발 문서 쪽 연결 · 해제', () => {
  it(
    '열려 있는 기획 문서에 바로 보이고, 두 번 이어도 하나이며, 풀면 사라진다',
    async () => {
      const { key, prd, itemKey, item } = await projectWithFr(f, 'O');
      const doc = await newDoc(f, key, '저장 API');
      const client = await connect(
        auth.baseUrl,
        prd.documentId,
        f.teammate.cookie,
      );
      const seen = () => selectLinks(client.doc).map((l) => l.targetDocument);

      for (let round = 0; round < 2; round += 1) {
        const linked = await callPlanningLinks(f, key, doc.id, {
          method: 'POST',
          body: item,
        });
        expect(linked.status).toBe(NO_CONTENT);
      }
      await waitFor(() => seen().length > 0);
      expect(seen()).toEqual([doc.id]);
      expect(await planningLinks(f, key, doc.id)).toEqual([
        {
          ...item,
          documentKind: 'prd',
          kind: 'requirement',
          code: 'FR-01',
          label: '공고 저장',
          deleted: false,
        },
      ]);
      const [row] = await devLinks(f, key, prd.documentId);
      expect(row).toMatchObject({ itemKey, devDocs: [{ devDocId: doc.id }] });

      const unlinked = await callPlanningLinks(f, key, doc.id, {
        method: 'DELETE',
        body: item,
      });
      expect(unlinked.status).toBe(NO_CONTENT);
      await waitFor(() => seen().length === 0);
      expect(await planningLinks(f, key, doc.id)).toEqual([]);
      client.close();
    },
    STORE_TIMEOUT_MS,
  );

  it('다른 팀은 404, 다른 프로젝트의 항목 · 개발 문서도 404, FR · 화면이 아니면 400', async () => {
    const { key, item } = await projectWithFr(f, 'R');
    const doc = await newDoc(f, key, '우리 문서');
    const other = await projectWithFr(f, 'RO');
    const foreign = await newDoc(f, other.key, '남의 문서');
    const post = (body: unknown) => ({ method: 'POST', body });
    const outsider = f.otherTeamMember.cookie;
    const refused = await Promise.all([
      callPlanningLinks(f, key, doc.id, post(other.item)),
      callPlanningLinks(f, key, foreign.id, post(item)),
      callPlanningLinks(f, key, doc.id, { ...post(item), cookie: outsider }),
      callPlanningLinks(f, key, doc.id, { cookie: outsider }),
      callPlanningLinks(f, other.key, doc.id),
    ]);
    expect(refused.map(({ status }) => status)).toEqual(
      refused.map(() => NOT_FOUND),
    );
    expect(await planningLinks(f, key, doc.id)).toEqual([]);

    const policy = await planningDraft(f, key, 'policy');
    addPolicyTable(policy.doc, { title: '회원', at: { x: 0, y: 0 } });
    await policy.save();
    const row = await tenant().anchor.findFirstOrThrow({
      where: { documentId: policy.documentId },
    });
    const denied = await callPlanningLinks(
      f,
      key,
      doc.id,
      post({ documentId: policy.documentId, itemKey: row.itemKey }),
    );
    expect((await problemOf(denied, BAD_REQUEST)).code).toBe(
      ErrorCode.DevLinkItemUnsupported,
    );
  });

  it('지운 기획 항목은 deleted로 남고 새로 이을 수 없지만, 남은 연결은 풀 수 있다', async () => {
    const { key, prd, itemKey, item } = await projectWithFr(f, 'G');
    const doc = await newDoc(f, key, '저장 API');
    linkDevDoc(prd, itemKey, doc.id);
    await prd.save();
    deletePrdRow(prd.doc, itemKey);
    await prd.save();
    expect(await planningLinks(f, key, doc.id)).toEqual([
      expect.objectContaining({ ...item, deleted: true }),
    ]);

    const call = (method: string) =>
      callPlanningLinks(f, key, doc.id, { method, body: item });
    expect((await call('POST')).status).toBe(NOT_FOUND);
    expect((await call('DELETE')).status).toBe(NO_CONTENT);
    expect(await planningLinks(f, key, doc.id)).toEqual([]);
  });
});
