import { AnchorKind, DocumentVariant, PlanningKind } from '@polaris/schema';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { sha256Hex } from '@/common/crypto/token.ts';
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

const CONTAINER_TIMEOUT_MS = 120_000;
const DISALLOWED_ANCHOR_COUNT = 22;
const KEYWORD = 'SQUEEZE';
const ALLOWED_PROJECT_KEY = 'ATLAS';

let testDb: TestDatabase;
let auth: AuthApp;
let team: TeamFixture;
let member: UserFixture;
let scopedToken: string;
let emptyIaDocId: string;
let emptyDevDocId: string;
let allowedAnchorKey: string;

beforeAll(async () => {
  testDb = await startTestDatabase();
  auth = await startAuthApp(testDb.databaseUrl);
  team = await createTeam({ testDb, auth }, 'W14-03 Security');
  member = await createMember({ testDb, auth }, team, 'member');
  const scoped = await createPat(auth, team, member.cookie, {
    name: 'ATLAS-Only',
    scopes: ['read'],
    projectIds: [team.projectDirectId],
  });
  scopedToken = scoped.token;

  const tenant = testDb.db.tenant(team.id);
  const webPrd = await tenant.document.create({
    data: {
      workspaceId: team.id,
      projectId: team.projectOtherId,
      type: PlanningKind.enum.prd,
      createdBy: member.id,
    },
  });
  for (let i = 0; i < DISALLOWED_ANCHOR_COUNT; i += 1) {
    await tenant.anchor.create({
      data: {
        workspaceId: team.id,
        documentId: webPrd.id,
        itemKey: randomUUID(),
        kind: AnchorKind.enum.requirement,
        label: `${KEYWORD} ${String(i).padStart(2, '0')}`,
        contentHash: sha256Hex(`web-${i}`),
      },
    });
  }

  const atlasPrd = await tenant.document.create({
    data: {
      workspaceId: team.id,
      projectId: team.projectDirectId,
      type: PlanningKind.enum.prd,
      createdBy: member.id,
    },
  });
  allowedAnchorKey = randomUUID();
  await tenant.anchor.create({
    data: {
      workspaceId: team.id,
      documentId: atlasPrd.id,
      itemKey: allowedAnchorKey,
      kind: AnchorKind.enum.requirement,
      label: `ZZZ ${KEYWORD} 허용`,
      contentHash: sha256Hex('atlas-allowed'),
    },
  });

  const emptyIa = await tenant.document.create({
    data: {
      workspaceId: team.id,
      projectId: team.projectDirectId,
      type: PlanningKind.enum.ia,
      createdBy: member.id,
    },
  });
  emptyIaDocId = emptyIa.id;

  const emptyDev = await tenant.devDoc.create({
    data: {
      workspaceId: team.id,
      projectId: team.projectDirectId,
      kind: 'markdown',
      slug: 'empty-dev-doc',
      fileName: 'empty-dev-doc',
      title: '빈 개발 문서',
      createdBy: member.id,
    },
  });
  await tenant.document.create({
    data: {
      workspaceId: team.id,
      projectId: team.projectDirectId,
      type: 'dev_doc',
      title: emptyDev.title,
      devDocId: emptyDev.id,
      variant: DocumentVariant.enum.human,
      createdBy: member.id,
    },
  });
  emptyDevDocId = emptyDev.id;
}, CONTAINER_TIMEOUT_MS);

afterAll(async () => {
  await auth.app.close();
  await testDb.stop();
});

describe('W14-03 리뷰 보강 (#12 #22)', () => {
  it('비허용 프로젝트 결과가 한도를 넘겨도 SQL 필터로 허용 결과를 유지한다 (#22)', async () => {
    const res = await callMcpTool<{
      others: { project: { key: string }; itemKey?: string }[];
    }>(auth, scopedToken, 'search', { q: KEYWORD });
    expect(res.isError).toBe(false);
    expect(
      res.body.others.every((hit) => hit.project.key === ALLOWED_PROJECT_KEY),
    ).toBe(true);
    expect(
      res.body.others.some((hit) => hit.itemKey === allowedAnchorKey),
    ).toBe(true);
  });

  it('미저장 기획 문서는 첫 틀을 저장하고 일관된 rev를 반환한다 (#12)', async () => {
    const first = await callMcpTool<{
      rev: string;
      anchorCount: number;
      content: string;
    }>(auth, scopedToken, 'read_document', {
      projectKey: 'ATLAS',
      documentId: emptyIaDocId,
    });
    expect(first.isError).toBe(false);
    expect(first.body.anchorCount).toBeGreaterThan(0);

    const saved = await testDb.db
      .tenant(team.id)
      .documentContent.findUnique({ where: { documentId: emptyIaDocId } });
    expect(saved).not.toBeNull();

    const second = await callMcpTool<{ rev: string }>(
      auth,
      scopedToken,
      'read_document',
      { projectKey: 'ATLAS', documentId: emptyIaDocId },
    );
    expect(second.body.rev).toBe(first.body.rev);
  });

  it('미저장 개발 문서는 rev를 null로 반환한다 (#12)', async () => {
    const res = await callMcpTool<{ rev: string | null }>(
      auth,
      scopedToken,
      'read_dev_doc',
      { projectKey: 'ATLAS', devDocId: emptyDevDocId },
    );
    expect(res.isError).toBe(false);
    expect(res.body.rev).toBeNull();
  });
});
