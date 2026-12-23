import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { linkStatus } from '@/modules/projection/link-status.ts';
import { type AuthApp, startAuthApp } from './support/auth-app.ts';
import { newDoc } from './support/dev-doc-body.ts';
import {
  callProject,
  callRenameDevDoc,
  createCommonDevDoc,
  freshProject,
  readTree,
} from './support/dev-doc-fixture.ts';
import {
  addFr,
  devLinks,
  linkDevDoc,
  planningDraft,
} from './support/dev-link-fixture.ts';
import {
  CREATED,
  NO_CONTENT,
  OK,
  type QaCaseFixture,
  startQaCaseFixture,
} from './support/qa-case-fixture.ts';
import {
  startTestDatabase,
  type TestDatabase,
} from './support/test-database.ts';
import { CONTAINER_TIMEOUT_MS } from './support/timeouts.ts';

const MIGRATION = new URL(
  '../prisma/migrations/20261223090000_dev_links/migration.sql',
  import.meta.url,
);
const BACKFILL = /INSERT INTO "anchor"[^;]+;/;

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

const anchorOf = (devDocId: string) =>
  tenant().anchor.findUnique({ where: { devDocId } });

async function trash(key: string, targetId: string): Promise<string> {
  const response = await callProject(f, `${key}/trash`, f.member.cookie, {
    method: 'POST',
    body: { kind: 'dev_document', targetId },
  });
  expect(response.status).toBe(CREATED);
  return ((await response.json()) as { id: string }).id;
}

describe('개발 문서 anchor (알림 노트 6절)', () => {
  it('브랜치 문서 · 공통 문서 · 고정 문서를 만들면 하나씩 생긴다', async () => {
    const key = await freshProject(f, 'C');
    const branchDoc = await newDoc(f, key, '저장 API');
    const common = await createCommonDevDoc(f, key, '용어집');
    const tree = await readTree(f, key);
    await readTree(f, key);
    expect(await anchorOf(branchDoc.id)).toMatchObject({
      kind: 'dev_doc',
      itemKey: branchDoc.id,
      label: '저장 API',
      documentId: null,
      contentHash: null,
      deleted: false,
    });
    const ids = tree.common.map(({ id }) => id);
    expect(ids).toContain(common.id);
    expect(ids.length).toBeGreaterThan(1);
    expect(
      await tenant().anchor.count({ where: { devDocId: { in: ids } } }),
    ).toBe(ids.length);
  });

  it('이름 변경 · 휴지통 · 복원 · 영구 삭제가 연결된 FR에 그대로 보인다', async () => {
    const key = await freshProject(f, 'Y');
    const doc = await newDoc(f, key, '옛 이름');
    const prd = await planningDraft(f, key, 'prd');
    const itemKey = addFr(prd, '공고 저장');
    linkDevDoc(prd, itemKey, doc.id);
    await prd.save();
    const shown = async () =>
      (await devLinks(f, key, prd.documentId))[0]?.devDocs[0];
    const status = async () => {
      const link = await tenant().link.findFirstOrThrow({
        where: { targetDevDocId: doc.id },
        include: { target: true },
      });
      return linkStatus(link, link.target);
    };

    expect((await callRenameDevDoc(f, key, doc.id, '새 이름')).status).toBe(OK);
    expect((await anchorOf(doc.id))?.label).toBe('새 이름');
    expect(await shown()).toMatchObject({ title: '새 이름', deleted: false });
    expect(await status()).toBe('ok');

    const first = await trash(key, doc.id);
    expect((await anchorOf(doc.id))?.deleted).toBe(true);
    expect(await shown()).toMatchObject({ title: '새 이름', deleted: true });
    expect(await status()).toBe('broken');

    const restored = await callProject(
      f,
      `${key}/trash/${first}/restore`,
      f.member.cookie,
      { method: 'POST' },
    );
    expect(restored.status).toBe(NO_CONTENT);
    expect(await shown()).toMatchObject({ deleted: false });

    const purged = await callProject(
      f,
      `${key}/trash/${await trash(key, doc.id)}`,
      f.owner.cookie,
      { method: 'DELETE' },
    );
    expect(purged.status).toBe(NO_CONTENT);
    expect(await anchorOf(doc.id)).toBeNull();
    const gone = {
      devDocId: doc.id,
      title: '새 이름',
      fileName: '새 이름',
      status: null,
      deleted: true,
    };
    expect(await shown()).toEqual(gone);

    addFr(prd, '다시 저장해도 이름 사본이 남는다');
    await prd.save();
    const [again] = await devLinks(f, key, prd.documentId);
    expect(again?.devDocs).toEqual([gone]);
  });

  it('마이그레이션은 이미 있는 개발 문서마다 anchor를 만들고 휴지통 문서는 deleted로 둔다', async () => {
    const key = await freshProject(f, 'F');
    const live = await newDoc(f, key, '살아 있는 문서');
    const trashed = await newDoc(f, key, '휴지통 문서');
    await trash(key, trashed.id);
    for (const { id } of await testDb.db.global.workspace.findMany()) {
      await testDb.db
        .tenant(id)
        .anchor.deleteMany({ where: { devDocId: { not: null } } });
    }

    const statement = BACKFILL.exec(await readFile(MIGRATION, 'utf8'))?.[0];
    expect(statement).toBeDefined();
    // eslint-disable-next-line no-restricted-syntax -- 적용된 마이그레이션의 백필 문장을 그대로 다시 돌려 확인한다
    await testDb.prisma.$executeRawUnsafe(statement ?? '');

    expect(await anchorOf(live.id)).toMatchObject({
      kind: 'dev_doc',
      itemKey: live.id,
      label: '살아 있는 문서',
      deleted: false,
    });
    expect((await anchorOf(trashed.id))?.deleted).toBe(true);
    expect(
      await tenant().anchor.count({ where: { devDocId: { not: null } } }),
    ).toBe(await tenant().devDoc.count());
  });

  it('기획 문서와 개발 문서를 함께 갖거나 둘 다 없는 anchor는 DB가 막는다', async () => {
    const base = { workspaceId: f.workspaceId, itemKey: randomUUID() };
    await expect(
      tenant().anchor.create({ data: { ...base, kind: 'dev_doc' } }),
    ).rejects.toThrow();
    const prd = await planningDraft(f, await freshProject(f, 'K'), 'prd');
    await expect(
      tenant().anchor.create({
        data: { ...base, documentId: prd.documentId, kind: 'dev_doc' },
      }),
    ).rejects.toThrow();
  });
});
