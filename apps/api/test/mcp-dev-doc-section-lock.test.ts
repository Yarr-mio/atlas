import { markdownTextOf, selectMarkdown } from '@polaris/doc-model';
import { DevDocCategory, ErrorCode } from '@polaris/schema';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import * as Y from 'yjs';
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
  const team = await createTeam(ctx, 'W14 Section Lock');
  member = await createMember(ctx, team, 'member');
  const pat = await createPat(auth, team, member.cookie, {
    name: 'Section Lock PAT',
    scopes: ['read', 'write'],
  });
  memberToken = pat.token;
}, CONTAINER_TIMEOUT_MS);

afterAll(async () => {
  await auth.app.close();
  await testDb.stop();
});

describe('edit_dev_doc 절 잠금 (#439)', () => {
  it('다른 절이 바뀌어도 expectedSectionHash가 맞으면 수정하고, 같은 절이 바뀌었으면 막는다 (#439)', async () => {
    interface EditResult {
      code?: string;
      rev: string;
      sections: { title: string; sectionHash?: string }[];
    }
    const created = await call<{ devDoc: { id: string }; rev: string }>(
      memberToken,
      'create_dev_doc',
      {
        projectKey: 'ATLAS',
        title: '절 잠금',
        branchName: 'feat/w14-fix10-section-lock',
        category: DevDocCategory.enum.design,
        markdown: '## A\na\n\n## B\nb\n',
      },
    );
    const target = { projectKey: 'ATLAS', devDocId: created.body.devDoc.id };
    const edit = (args: Record<string, unknown>) =>
      call<EditResult>(memberToken, 'edit_dev_doc', {
        ...target,
        op: 'replace_section',
        ...args,
      });
    const read = await call<EditResult>(memberToken, 'read_dev_doc', target);
    const hashOf = (body: EditResult, title: string) =>
      body.sections.find((section) => section.title === title)?.sectionHash;
    const stale = {
      baseRev: read.body.rev,
      sectionTitle: 'A',
      expectedSectionHash: hashOf(read.body, 'A'),
    };
    expect(stale.expectedSectionHash).toBeTruthy();

    const other = await edit({ sectionTitle: 'B', content: 'b-edited' });
    expect(other.isError).toBe(false);
    expect(hashOf(other.body, 'B')).toBeTruthy();
    expect(hashOf(other.body, 'A')).toBeUndefined();

    const revOnly = await edit({
      baseRev: stale.baseRev,
      sectionTitle: 'A',
      content: 'rev-only',
    });
    expect(revOnly.body.code).toBe(ErrorCode.DocumentRevConflict);

    const locked = await edit({ ...stale, content: 'a-edited' });
    expect(locked.isError).toBe(false);
    const after = await call<{ content: string }>(
      memberToken,
      'read_dev_doc',
      target,
    );
    expect(JSON.stringify(after.body)).toContain('a-edited');
    expect(JSON.stringify(after.body)).toContain('b-edited');

    const sameSection = await edit({ ...stale, content: 'overwrite' });
    expect(sameSection.body.code).toBe(ErrorCode.DocumentRevConflict);
    // 지금 잠금 값을 주면 다시 읽지 않고 그대로 보내 읽지 않은 변경을 덮는다(#457)
    for (const conflict of [revOnly, sameSection]) {
      expect(Object.keys(conflict.body)).toEqual(['code', 'message']);
    }
    const newSection = {
      op: 'append_section',
      sectionTitle: 'C',
      content: 'c',
    };
    const appended = await edit({ ...newSection, baseRev: stale.baseRev });
    expect(appended.body.code).toBe(ErrorCode.DocumentRevConflict);
    const lockedNew = await edit({ ...stale, ...newSection });
    expect(lockedNew.body.code).toBe('agent.invalid_input');
  });

  it('읽은 뒤 다른 변경이 있었으면 수정 응답의 rev는 null이라, 읽지 않은 변경을 baseRev로 덮지 못한다 (#439)', async () => {
    interface EditResult {
      code?: string;
      rev: string | null;
      sections: { title: string; sectionHash?: string }[];
    }
    const created = await call<{ devDoc: { id: string }; rev: string }>(
      memberToken,
      'create_dev_doc',
      {
        projectKey: 'ATLAS',
        title: '수정 응답의 rev',
        branchName: 'feat/w14-fix10-edit-rev',
        category: DevDocCategory.enum.design,
        markdown: '## A\na\n\n## B\nb\n',
      },
    );
    const target = { projectKey: 'ATLAS', devDocId: created.body.devDoc.id };
    const edit = (args: Record<string, unknown>) =>
      call<EditResult>(memberToken, 'edit_dev_doc', {
        ...target,
        op: 'replace_section',
        ...args,
      });
    const read = () =>
      call<EditResult & { content: string }>(
        memberToken,
        'read_dev_doc',
        target,
      );
    const lockFirst = ({ rev, sections }: EditResult) => ({
      baseRev: rev,
      sectionTitle: sections[0]?.title,
      expectedSectionHash: sections[0]?.sectionHash,
    });

    const seen = lockFirst((await read()).body);
    const human = await edit({ sectionTitle: 'B', content: 'by human' });
    expect(human.body.rev).toBeNull();
    const locked = await edit({ ...seen, content: 'by agent' });
    expect(locked.isError).toBe(false);
    expect(locked.body.rev).toBeNull();

    const latest = await read();
    expect(latest.body.content).toBe('## A\nby agent\n\n## B\nby human\n');
    const next = await edit({ ...lockFirst(latest.body), content: 'again' });
    expect(next.body.rev).toBe((await read()).body.rev);
    const chained = await edit({
      baseRev: next.body.rev,
      sectionTitle: 'B',
      content: 'after reading',
    });
    expect(chained.isError).toBe(false);
  });

  it('다른 절에 글을 쓰는 사람의 자리와 끝 공백은 AI 수정 · 되돌리기 뒤에도 그대로다 (#439)', async () => {
    const markdown = '## A\nalpha\n\n## B\nbravo \n\n';
    const created = await call<{
      devDoc: { id: string; documents: { human: string } };
    }>(memberToken, 'create_dev_doc', {
      projectKey: 'ATLAS',
      title: '사람과 함께 편집',
      branchName: 'feat/w14-fix10-typing',
      category: DevDocCategory.enum.design,
      markdown,
    });
    const { id: devDocId, documents } = created.body.devDoc;
    const human = await connect(auth.baseUrl, documents.human, member.cookie);
    const text = markdownTextOf(human.doc);
    expect(selectMarkdown(human.doc)).toBe(markdown);
    const cursor = Y.createRelativePositionFromTypeIndex(
      text,
      markdown.indexOf('bravo') + 3,
    );
    const typeAtCursor = (typed: string) =>
      text.insert(
        Y.createAbsolutePositionFromRelativePosition(cursor, human.doc)!.index,
        typed,
      );

    const edited = await call<{ changeId: string }>(
      memberToken,
      'edit_dev_doc',
      {
        projectKey: 'ATLAS',
        devDocId,
        op: 'replace_section',
        sectionTitle: 'A',
        content: 'by agent',
      },
    );
    await waitFor(() => selectMarkdown(human.doc).includes('by agent'));
    typeAtCursor('1');
    expect(selectMarkdown(human.doc)).toBe(
      '## A\nby agent\n\n## B\nbra1vo \n\n',
    );

    const reverted = await call(memberToken, 'revert_change', {
      projectKey: 'ATLAS',
      changeId: edited.body.changeId,
    });
    expect(reverted.isError).toBe(false);
    await waitFor(() => selectMarkdown(human.doc).includes('alpha'));
    typeAtCursor('2');
    expect(selectMarkdown(human.doc)).toBe('## A\nalpha\n\n## B\nbra12vo \n\n');
    human.close();
  });
});
