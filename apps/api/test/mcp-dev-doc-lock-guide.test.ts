import { markdownTextOf, selectMarkdown } from '@polaris/doc-model';
import { DevDocCategory, ErrorCode } from '@polaris/schema';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import * as Y from 'yjs';
import { MCP_MAX_CHUNK_CHARS } from '@/mcp/core/chunking.ts';
import { LiveDocuments } from '@/modules/document/live-documents.ts';
import { type AuthApp, startAuthApp } from './support/auth-app.ts';
import { connect, waitFor } from './support/collab-client.ts';
import {
  createMember,
  createPat,
  createTeam,
  type UserFixture,
} from './support/mcp-fixture.ts';
import { callMcpTool } from './support/mcp-tools-seed.ts';
import {
  startTestDatabase,
  type TestDatabase,
} from './support/test-database.ts';
import { CONTAINER_TIMEOUT_MS } from './support/timeouts.ts';

let testDb: TestDatabase;
let auth: AuthApp;
let member: UserFixture;
let memberToken: string;

const call = <T = unknown>(
  token: string,
  name: string,
  args: Record<string, unknown> = {},
) => callMcpTool<T>(auth, token, name, args);

beforeAll(async () => {
  testDb = await startTestDatabase();
  auth = await startAuthApp(testDb.databaseUrl);
  const ctx = { testDb, auth };
  const team = await createTeam(ctx, 'W14 Lock Guide');
  member = await createMember(ctx, team, 'member');
  const pat = await createPat(auth, team, member.cookie, {
    name: 'Lock Guide PAT',
    scopes: ['read', 'write'],
  });
  memberToken = pat.token;
}, CONTAINER_TIMEOUT_MS);

const liveDoc = (documentId: string) =>
  auth.app.get(LiveDocuments).open(documentId) ?? new Y.Doc();

afterAll(async () => {
  await auth.app.close();
  await testDb.stop();
});

describe('sectionHash로 잠글 수 없던 섹션 고치기 (#457)', () => {
  it('NUL이 든 섹션도 읽을 때 받은 sectionHash로 잠가 고칠 수 있다', async () => {
    const created = await call<{
      devDoc: { id: string; documents: { human: string } };
    }>(memberToken, 'create_dev_doc', {
      projectKey: 'ATLAS',
      title: 'NUL이 든 문서',
      branchName: 'feat/w14-fix14-nul',
      category: DevDocCategory.enum.design,
      markdown: '## A\nalpha\n\n## B\nbravo\n',
    });
    const { id: devDocId, documents } = created.body.devDoc;
    const target = { projectKey: 'ATLAS', devDocId };
    const human = await connect(auth.baseUrl, documents.human, member.cookie);
    const text = markdownTextOf(human.doc);
    text.insert(selectMarkdown(human.doc).indexOf('bravo') + 2, '\0');
    text.insert(selectMarkdown(human.doc).indexOf('alpha') + 2, '\0');
    const read = () =>
      call<{
        content: string;
        sections: { title: string; sectionHash?: string }[];
      }>(memberToken, 'read_dev_doc', target);
    await waitFor(() =>
      selectMarkdown(liveDoc(documents.human)).includes('br\0avo'),
    );

    const seen = await read();
    expect(seen.body.content).toBe('## A\nalpha\n\n## B\nbravo\n');
    const edit = (index: number, args: Record<string, unknown>) =>
      call<{ changeId: string }>(memberToken, 'edit_dev_doc', {
        ...target,
        sectionTitle: seen.body.sections[index]?.title,
        expectedSectionHash: seen.body.sections[index]?.sectionHash,
        ...args,
      });
    const replaced = await edit(0, { op: 'replace_section', content: 'new' });
    expect(replaced.isError, JSON.stringify(replaced.body)).toBe(false);
    const part = await edit(1, {
      op: 'str_replace',
      oldStr: 'bravo',
      newStr: 'by agent',
    });
    expect(part.isError, JSON.stringify(part.body)).toBe(false);
    expect((await read()).body.content).toBe('## A\nnew\n\n## B\nby agent\n');

    for (const { body } of [part, replaced]) {
      const reverted = await call(memberToken, 'revert_change', {
        projectKey: 'ATLAS',
        changeId: body.changeId,
      });
      expect(reverted.isError, JSON.stringify(reverted.body)).toBe(false);
    }
    expect((await read()).body.content).toBe(seen.body.content);
    human.close();
  });

  it('너무 길어 sectionHash가 없는 섹션도 다른 변경이 이어지는 동안 str_replace로 고칠 수 있다', async () => {
    const created = await call<{ devDoc: { id: string }; rev: string }>(
      memberToken,
      'create_dev_doc',
      {
        projectKey: 'ATLAS',
        title: '긴 섹션',
        branchName: 'feat/w14-fix14-long-section',
        category: DevDocCategory.enum.design,
        markdown: `## 긴 섹션\n고칠 곳\n${'가나다라\n'.repeat(MCP_MAX_CHUNK_CHARS / 5)}\n## B\nb\n`,
      },
    );
    const target = { projectKey: 'ATLAS', devDocId: created.body.devDoc.id };
    const { body } = await call<{ sections: { sectionHash?: string }[] }>(
      memberToken,
      'read_dev_doc',
      target,
    );
    expect(body.sections[0]).not.toHaveProperty('sectionHash');

    await call(memberToken, 'edit_dev_doc', {
      ...target,
      op: 'replace_section',
      sectionTitle: 'B',
      content: 'by human',
    });
    const fix = {
      ...target,
      op: 'str_replace',
      sectionTitle: '긴 섹션',
      oldStr: '고칠 곳',
      newStr: '고친 곳',
    };
    const locked = await call<{ code: string; message: string }>(
      memberToken,
      'edit_dev_doc',
      { ...fix, baseRev: created.body.rev },
    );
    expect(locked.body.code).toBe(ErrorCode.DocumentRevConflict);
    expect(locked.body.message).toContain('str_replace');
    const unlocked = await call(memberToken, 'edit_dev_doc', fix);
    expect(unlocked.isError, JSON.stringify(unlocked.body)).toBe(false);
  });
});
