import {
  DevDocCategory,
  type DevDocHistory,
  DocumentVariant,
  ErrorCode,
} from '@polaris/schema';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { type AuthApp, startAuthApp } from './support/auth-app.ts';
import {
  createMember,
  createPat,
  createTeam,
  restRequest,
  type TeamFixture,
  type UserFixture,
} from './support/mcp-fixture.ts';
import { callMcpTool } from './support/mcp-tools-seed.ts';
import {
  startTestDatabase,
  type TestDatabase,
} from './support/test-database.ts';

const CONTAINER_TIMEOUT_MS = 120_000;
const OK = 200;

let testDb: TestDatabase;
let auth: AuthApp;
let team: TeamFixture;
let owner: UserFixture;
let member: UserFixture;
let memberPatName: string;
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
  team = await createTeam(ctx, 'W14-04 Fixes');
  owner = await createMember(ctx, team, 'owner');
  member = await createMember(ctx, team, 'member');
  memberPatName = 'Kicked Member PAT';
  const pat = await createPat(auth, team, member.cookie, {
    name: memberPatName,
    scopes: ['read', 'write'],
  });
  memberToken = pat.token;
}, CONTAINER_TIMEOUT_MS);

afterAll(async () => {
  await auth.app.close();
  await testDb.stop();
});

describe('W14-04 리뷰 보강 통합 테스트 (#2 #6 #13 #18 #24)', () => {
  it('다른 절이 바뀌어도 expectedSectionHash가 맞으면 수정하고, 같은 절이 바뀌었으면 막는다 (#439)', async () => {
    interface EditResult {
      code?: string;
      rev: string;
      sections: { title: string; sectionHash: string }[];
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
    expect(hashOf(other.body, 'A')).toBe(stale.expectedSectionHash);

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
    const appended = await edit({
      ...stale,
      op: 'append_section',
      sectionTitle: 'C',
      content: 'c',
    });
    expect(appended.body.code).toBe(ErrorCode.DocumentRevConflict);
  });

  it('동시 edit_dev_doc은 잠금 안에서 baseRev 충돌을 잡고 병렬 편집을 유실하지 않는다 (#2)', async () => {
    const created = await call<{ devDoc: { id: string }; rev: string }>(
      memberToken,
      'create_dev_doc',
      {
        projectKey: 'ATLAS',
        title: '동시 편집',
        branchName: 'feat/w14-04-concurrent',
        category: DevDocCategory.enum.design,
        markdown: '## A\na\n\n## B\nb\n',
      },
    );
    const devDocId = created.body.devDoc.id;

    const [r1, r2] = await Promise.all([
      call<{ code?: string }>(memberToken, 'edit_dev_doc', {
        projectKey: 'ATLAS',
        devDocId,
        op: 'replace_section',
        baseRev: created.body.rev,
        sectionTitle: 'A',
        content: 'AGENT-1',
      }),
      call<{ code?: string }>(memberToken, 'edit_dev_doc', {
        projectKey: 'ATLAS',
        devDocId,
        op: 'replace_section',
        baseRev: created.body.rev,
        sectionTitle: 'B',
        content: 'AGENT-2',
      }),
    ]);
    const errors = [r1, r2].filter((r) => r.isError);
    expect(errors).toHaveLength(1);
    expect(errors[0]?.body.code).toBe(ErrorCode.DocumentRevConflict);

    const [b1, b2] = await Promise.all([
      call(memberToken, 'edit_dev_doc', {
        projectKey: 'ATLAS',
        devDocId,
        op: 'replace_section',
        sectionTitle: 'A',
        content: 'PARALLEL-A',
      }),
      call(memberToken, 'edit_dev_doc', {
        projectKey: 'ATLAS',
        devDocId,
        op: 'replace_section',
        sectionTitle: 'B',
        content: 'PARALLEL-B',
      }),
    ]);
    expect(b1.isError).toBe(false);
    expect(b2.isError).toBe(false);
    const finalRead = await call<{ content: string }>(
      memberToken,
      'read_dev_doc',
      { projectKey: 'ATLAS', devDocId },
    );
    expect(finalRead.body.content).toContain('PARALLEL-A');
    expect(finalRead.body.content).toContain('PARALLEL-B');
  });

  it('upsert_endpoint 이후 엔드포인트를 다시 수정하면 이전 변경 revert가 충돌로 막힌다 (#6)', async () => {
    const first = await call<{ changeId: string }>(
      memberToken,
      'upsert_endpoint',
      {
        projectKey: 'ATLAS',
        method: 'get',
        path: '/api/conflict',
        summary: 'v1',
        description: 'd0',
      },
    );
    expect(first.isError).toBe(false);
    const second = await call<{ changeId: string }>(
      memberToken,
      'upsert_endpoint',
      {
        projectKey: 'ATLAS',
        method: 'get',
        path: '/api/conflict',
        summary: 'v2',
      },
    );
    expect(second.isError).toBe(false);
    const third = await call(memberToken, 'upsert_endpoint', {
      projectKey: 'ATLAS',
      method: 'get',
      path: '/api/conflict',
      description: 'later-human',
    });
    expect(third.isError).toBe(false);

    const revert = await call<{ code: string }>(memberToken, 'revert_change', {
      projectKey: 'ATLAS',
      changeId: second.body.changeId,
    });
    expect(revert.isError).toBe(true);
    expect(revert.body.code).toBe(ErrorCode.DocumentRevertConflict);
  });

  it('human · agent가 모두 있을 때 variant 없는 read/edit는 agent를 고른다 (#13)', async () => {
    const created = await call<{ devDoc: { id: string } }>(
      memberToken,
      'create_dev_doc',
      {
        projectKey: 'ATLAS',
        title: '이중 본문',
        branchName: 'feat/w14-04-variant',
        category: DevDocCategory.enum.design,
        markdown: '## 개요\n사람용\n',
        variant: DocumentVariant.enum.human,
      },
    );
    const devDocId = created.body.devDoc.id;
    const tenant = testDb.db.tenant(team.id);
    await tenant.document.create({
      data: {
        workspaceId: team.id,
        projectId: team.projectDirectId,
        type: 'dev_doc',
        title: '이중 본문',
        devDocId,
        variant: DocumentVariant.enum.agent,
        createdBy: member.id,
      },
    });
    const read = await call<{ variant: string }>(memberToken, 'read_dev_doc', {
      projectKey: 'ATLAS',
      devDocId,
    });
    const edit = await call<{ variant: string }>(memberToken, 'edit_dev_doc', {
      projectKey: 'ATLAS',
      devDocId,
      op: 'append_section',
      sectionTitle: 'AI',
      content: '내용',
    });
    expect(read.body.variant).toBe(DocumentVariant.enum.agent);
    expect(edit.body.variant).toBe(DocumentVariant.enum.agent);
  });

  it('common: true, variant: agent 생성 실패 시 빈 문서를 남기지 않는다 (#24)', async () => {
    const tenant = testDb.db.tenant(team.id);
    const before = await tenant.devDoc.count({
      where: { projectId: team.projectDirectId, title: '실패 문서' },
    });
    const res = await call<{ code: string }>(memberToken, 'create_dev_doc', {
      projectKey: 'ATLAS',
      title: '실패 문서',
      common: true,
      variant: DocumentVariant.enum.agent,
      markdown: '## 규칙\n테스트\n',
    });
    expect(res.isError).toBe(true);
    expect(res.body.code).toBe('agent.invalid_input');
    const after = await tenant.devDoc.count({
      where: { projectId: team.projectDirectId, title: '실패 문서' },
    });
    expect(after).toBe(before);
  });

  it('멤버를 내보내도 이력의 via 클라이언트 이름이 유지된다 (#18)', async () => {
    const created = await call<{ devDoc: { id: string } }>(
      memberToken,
      'create_dev_doc',
      {
        projectKey: 'ATLAS',
        title: '이력 보존',
        branchName: 'feat/w14-04-via',
        category: DevDocCategory.enum.design,
        markdown: '## 개요\n처음\n',
      },
    );
    const devDocId = created.body.devDoc.id;
    const tenant = testDb.db.tenant(team.id);
    await tenant.workspaceMember.deleteMany({
      where: { workspaceId: team.id, userId: member.id },
    });

    const historyRes = await restRequest(
      auth,
      `/workspaces/${team.slug}/projects/ATLAS/dev-docs/${devDocId}/history`,
      owner.cookie,
    );
    expect(historyRes.status).toBe(OK);
    const history = (await historyRes.json()) as DevDocHistory;
    expect(history.items[0]?.actors[0]?.via).toBe(memberPatName);
  });
});
