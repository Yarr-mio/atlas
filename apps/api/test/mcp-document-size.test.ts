import { ensureSchemaVersion } from '@polaris/doc-model';
import {
  AGENT_DOCUMENT_MAX_BYTES,
  DEV_DOC_DOCUMENT_TYPE,
  ErrorCode,
} from '@polaris/schema';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import * as Y from 'yjs';
import { sha256Hex } from '@/common/crypto/token.ts';
import { CollabServer } from '@/collab/collab.server.ts';
import { replaceMarkdown } from '@/modules/dev-doc/dev-doc-agent-write-helpers.ts';
import { LiveDocuments } from '@/modules/document/live-documents.ts';
import { type AuthApp, startAuthApp } from './support/auth-app.ts';
import {
  createMember,
  createPat,
  createTeam,
  type TeamFixture,
  type UserFixture,
} from './support/mcp-fixture.ts';
import { callMcpTool } from './support/mcp-tools-seed.ts';
import {
  startTestDatabase,
  type TestDatabase,
} from './support/test-database.ts';
import { CONTAINER_TIMEOUT_MS } from './support/timeouts.ts';

const KIBIBYTE = 1024;
const REJECTED_WRITES = 3;
const SMALL_SECTION = 'x'.repeat(KIBIBYTE);

let testDb: TestDatabase;
let auth: AuthApp;
let team: TeamFixture;
let member: UserFixture;
let token: string;

const call = <T>(name: string, args: Record<string, unknown>) =>
  callMcpTool<T>(auth, token, name, { projectKey: 'ATLAS', ...args });

beforeAll(async () => {
  testDb = await startTestDatabase();
  auth = await startAuthApp(testDb.databaseUrl);
  const ctx = { testDb, auth };
  team = await createTeam(ctx, 'Document Size');
  member = await createMember(ctx, team, 'member');
  token = (
    await createPat(auth, team, member.cookie, {
      name: 'Writer',
      scopes: ['read', 'write'],
    })
  ).token;
}, CONTAINER_TIMEOUT_MS);

afterAll(async () => {
  await auth.app.close();
  await testDb.stop();
});

/** 본문이 bytes 크기인 공통 문서. 아직 아무도 열지 않아 저장된 상태를 그대로 불러온다 */
async function seedDoc(
  title: string,
  bytes: number,
): Promise<{ devDocId: string; documentId: string }> {
  const created = await call<{ devDoc: { id: string }; documentId: string }>(
    'create_dev_doc',
    { title, common: true },
  );
  expect(created.isError, JSON.stringify(created.body)).toBe(false);
  const { devDoc, documentId } = created.body;
  const doc = new Y.Doc();
  ensureSchemaVersion(doc);
  replaceMarkdown(doc, `## 큰 절\n${'a'.repeat(bytes)}\n`);
  const state = new Uint8Array(Y.encodeStateAsUpdate(doc));
  doc.destroy();
  const row = {
    state,
    contentHash: sha256Hex(title),
    schemaVersion: 1,
    size: state.byteLength,
  };
  await testDb.db.tenant(team.id).documentContent.upsert({
    where: { documentId },
    create: { workspaceId: team.id, documentId, ...row },
    update: row,
  });
  return { devDocId: devDoc.id, documentId };
}

async function savedSize(documentId: string): Promise<number> {
  const row = await testDb.db
    .tenant(team.id)
    .documentContent.findUniqueOrThrow({
      where: { documentId },
      select: { size: true },
    });
  return row.size;
}

const append = <T>(devDocId: string) =>
  call<T>('edit_dev_doc', {
    devDocId,
    op: 'append_section',
    sectionTitle: '추가 절',
    content: SMALL_SECTION,
  });

describe('에이전트가 쓰는 문서의 크기 상한', () => {
  it('상한 아래에서는 그대로 쓴다', async () => {
    const { devDocId } = await seedDoc('여유 있는 문서', KIBIBYTE);
    const res = await append(devDocId);
    expect(res.isError, JSON.stringify(res.body)).toBe(false);
  });

  it('상한을 넘기는 쓰기는 거절하고 문서를 그대로 둔다', async () => {
    const { devDocId, documentId } = await seedDoc(
      '꽉 찬 문서',
      AGENT_DOCUMENT_MAX_BYTES - KIBIBYTE / 2,
    );
    const before = await savedSize(documentId);
    const res = await append<{ code: string; message: string }>(devDocId);
    expect(res.isError).toBe(true);
    expect(res.body.code).toBe(ErrorCode.DocumentTooLarge);
    expect(res.body.message).toContain('2MB');
    expect(await savedSize(documentId)).toBe(before);
  });

  it('이미 상한을 넘은 문서도 줄이는 수정은 된다', async () => {
    const { devDocId } = await seedDoc(
      '이미 넘은 문서',
      AGENT_DOCUMENT_MAX_BYTES + KIBIBYTE,
    );
    const denied = await append<{ code: string }>(devDocId);
    expect(denied.body.code).toBe(ErrorCode.DocumentTooLarge);

    const shrunk = await call('edit_dev_doc', {
      devDocId,
      op: 'replace_section',
      sectionTitle: '큰 절',
      content: '줄인 본문',
    });
    expect(shrunk.isError, JSON.stringify(shrunk.body)).toBe(false);
    const next = await append(devDocId);
    expect(next.isError, JSON.stringify(next.body)).toBe(false);
  });

  it('거절되는 쓰기를 되풀이해도 열려 있는 문서가 커지지 않는다', async () => {
    const { devDocId, documentId } = await seedDoc(
      '편집 중인 꽉 찬 문서',
      AGENT_DOCUMENT_MAX_BYTES - KIBIBYTE / 2,
    );
    const { hocuspocus } = auth.app.get(CollabServer);
    const editor = await hocuspocus.openDirectConnection(documentId, {
      workspaceId: team.id,
      projectId: team.projectDirectId,
      documentId,
      documentType: DEV_DOC_DOCUMENT_TYPE,
      userId: member.id,
      userName: '테스터',
      sessionId: '',
      readOnly: false,
    });
    const openSize = () => Y.encodeStateAsUpdate(editor.document!).byteLength;
    try {
      const before = openSize();
      for (let i = 0; i < REJECTED_WRITES; i += 1) {
        const res = await append<{ code: string }>(devDocId);
        expect(res.body.code).toBe(ErrorCode.DocumentTooLarge);
      }
      expect(openSize()).toBe(before);
    } finally {
      await editor.disconnect();
    }
  });

  it('사람의 저장은 막지 않는다', async () => {
    const { documentId } = await seedDoc('사람이 쓰는 문서', KIBIBYTE);
    const stored = await auth.app.get(LiveDocuments).replace({
      target: {
        workspaceId: team.id,
        projectId: team.projectDirectId,
        documentId,
        documentType: DEV_DOC_DOCUMENT_TYPE,
      },
      userId: member.id,
      write: (doc) =>
        replaceMarkdown(doc, 'a'.repeat(AGENT_DOCUMENT_MAX_BYTES + KIBIBYTE)),
    });
    expect(stored.ok).toBe(true);
    expect(await savedSize(documentId)).toBeGreaterThan(
      AGENT_DOCUMENT_MAX_BYTES,
    );
  });
});
