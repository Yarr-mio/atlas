import {
  addPrdRow,
  ensureSchemaVersion,
  seedPrd,
  setPrdCell,
  setPrdInfo,
} from '@polaris/doc-model';
import {
  type DocumentProposalList,
  DocumentProposalStatus,
  ErrorCode,
  PlanningKind,
  PlanningWritePolicy,
} from '@polaris/schema';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import * as Y from 'yjs';
import { sha256Hex } from '@/common/crypto/token.ts';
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
const CONFLICT = 409;
const OPEN_LIMIT = 20;
const ACCEPTED_OVERFLOW = 51;

let testDb: TestDatabase;
let auth: AuthApp;
let team: TeamFixture;
let member: UserFixture;
let directToken: string;
let proposeToken: string;
let proposePrdId: string;

const call = <T = unknown>(
  token: string,
  name: string,
  args: Record<string, unknown> = {},
) => callMcpTool<T>(auth, token, name, args);

async function seedDoc(docId: string, product: string) {
  const doc = new Y.Doc();
  ensureSchemaVersion(doc);
  seedPrd(doc, { product, author: '효찬' });
  const state = new Uint8Array(Y.encodeStateAsUpdate(doc));
  doc.destroy();
  await testDb.db.tenant(team.id).documentContent.create({
    data: {
      workspaceId: team.id,
      documentId: docId,
      state,
      contentHash: sha256Hex(`seed-${docId}`),
      schemaVersion: 1,
      size: state.byteLength,
    },
  });
}

async function seedProposals(
  docId: string,
  count: number,
  status: DocumentProposalStatus,
) {
  const opsJson = {
    version: 1,
    kind: PlanningKind.enum.prd,
    ops: [{ op: 'add_row', table: 'functional', cells: { title: 'a' } }],
  };
  await testDb.db.tenant(team.id).documentProposal.createMany({
    data: Array.from({ length: count }, (_, i) => ({
      workspaceId: team.id,
      documentId: docId,
      userId: member.id,
      baseRev: `rev-${i}`,
      baseAnchorHashes: {},
      intent: `${status}-${i}`,
      opsJson,
      status,
      ...(status === DocumentProposalStatus.enum.accepted
        ? { resolvedBy: member.id, resolvedAt: new Date() }
        : {}),
    })),
  });
}

beforeAll(async () => {
  testDb = await startTestDatabase();
  auth = await startAuthApp(testDb.databaseUrl);
  const ctx = { testDb, auth };
  team = await createTeam(ctx, 'W14-05 Fixes');
  member = await createMember(ctx, team, 'member');
  const [direct, prop] = await Promise.all([
    createPat(auth, team, member.cookie, {
      name: 'Direct',
      scopes: ['read', 'write', 'propose'],
    }),
    createPat(auth, team, member.cookie, {
      name: 'ProposeWrite',
      scopes: ['read', 'write', 'propose'],
    }),
  ]);
  directToken = direct.token;
  proposeToken = prop.token;

  const tenant = testDb.db.tenant(team.id);
  const webPrd = await tenant.document.create({
    data: {
      workspaceId: team.id,
      projectId: team.projectOtherId,
      type: PlanningKind.enum.prd,
      createdBy: member.id,
    },
  });
  proposePrdId = webPrd.id;
  await seedDoc(proposePrdId, 'WEB초기');
}, CONTAINER_TIMEOUT_MS);

afterAll(async () => {
  await auth.app.close();
  await testDb.stop();
});

describe('W14-05 제안·요약·목록 보강 (#7 #8 #9 #25)', () => {
  it('non-anchor(set_info) 충돌 감지 · 요약 전후 값 · 목록 누락 방지 (#8 #9 #25)', async () => {
    const propRes = await call<{
      proposal: { id: string; changes: Record<string, unknown>[] };
    }>(proposeToken, 'edit_prd', {
      projectKey: 'WEB',
      documentId: proposePrdId,
      intent: '제품명 제안',
      ops: [{ op: 'set_info', field: 'product', value: '제안제품' }],
    });
    expect(propRes.body.proposal.changes[0]).toMatchObject({
      targetLabel: '제품명',
      before: 'WEB초기',
      after: '제안제품',
    });

    const tenant = testDb.db.tenant(team.id);
    const row = await tenant.documentContent.findUniqueOrThrow({
      where: { documentId: proposePrdId },
    });
    const liveDoc = new Y.Doc();
    Y.applyUpdate(liveDoc, row.state);
    setPrdInfo(liveDoc, 'product', 'LATER-HUMAN');
    const nextState = new Uint8Array(Y.encodeStateAsUpdate(liveDoc));
    liveDoc.destroy();
    await tenant.documentContent.update({
      where: { documentId: proposePrdId },
      data: { state: nextState, size: nextState.byteLength },
    });

    const acceptRes = await restRequest(
      auth,
      `/workspaces/${team.slug}/projects/WEB/documents/${proposePrdId}/proposals/${propRes.body.proposal.id}/accept`,
      member.cookie,
      { method: 'POST' },
    );
    expect(acceptRes.status).toBe(CONFLICT);
    expect(((await acceptRes.json()) as { code: string }).code).toBe(
      ErrorCode.ProposalConflict,
    );

    const openProp = await tenant.documentProposal.create({
      data: {
        workspaceId: team.id,
        documentId: proposePrdId,
        userId: member.id,
        baseRev: 'rev-old',
        baseAnchorHashes: {},
        intent: '오래된 열린 제안',
        opsJson: {
          version: 1,
          kind: PlanningKind.enum.prd,
          ops: [{ op: 'add_row', table: 'functional', cells: { title: 'x' } }],
        },
        status: DocumentProposalStatus.enum.open,
        createdAt: new Date('2026-01-01T00:00:00.000Z'),
      },
    });
    await seedProposals(
      proposePrdId,
      ACCEPTED_OVERFLOW,
      DocumentProposalStatus.enum.accepted,
    );
    const listRes = await call<DocumentProposalList>(
      proposeToken,
      'list_proposals',
      { projectKey: 'WEB', documentId: proposePrdId },
    );
    expect(listRes.body.items.some((i) => i.id === openProp.id)).toBe(true);
    expect(listRes.body.openCount).toBeGreaterThanOrEqual(1);
  });

  it('혼합 요청은 열린 제안 한도 초과 시 추가 연산도 반영하지 않는다 (#7)', async () => {
    const tenant = testDb.db.tenant(team.id);
    const mixedPrd = await tenant.document.create({
      data: {
        workspaceId: team.id,
        projectId: team.projectDirectId,
        type: PlanningKind.enum.prd,
        createdBy: member.id,
      },
    });
    const ydoc = new Y.Doc();
    ensureSchemaVersion(ydoc);
    seedPrd(ydoc, { product: '혼합', author: '효찬' });
    const existingRowId = addPrdRow(ydoc, 'functional');
    setPrdCell(ydoc, { rowId: existingRowId, column: 'title' }, '기존행');
    const state = new Uint8Array(Y.encodeStateAsUpdate(ydoc));
    ydoc.destroy();
    await tenant.documentContent.create({
      data: {
        workspaceId: team.id,
        documentId: mixedPrd.id,
        state,
        contentHash: sha256Hex('mixed'),
        schemaVersion: 1,
        size: state.byteLength,
      },
    });

    await tenant.project.update({
      where: { id: team.projectDirectId },
      data: {
        settings: {
          agentPlanningWritePolicy: PlanningWritePolicy.enum.propose_edits,
          agentDirectEdit: true,
        },
      },
    });
    await seedProposals(
      mixedPrd.id,
      OPEN_LIMIT,
      DocumentProposalStatus.enum.open,
    );
    try {
      const res = await call<{ code: string }>(directToken, 'edit_prd', {
        projectKey: 'ATLAS',
        documentId: mixedPrd.id,
        intent: '혼합 초과',
        ops: [
          { op: 'add_row', table: 'functional', cells: { title: '중복금지' } },
          { op: 'update_row', rowId: existingRowId, cells: { title: '수정' } },
        ],
      });
      expect(res.body.code).toBe(ErrorCode.ProposalLimitExceeded);
      const afterRow = await tenant.documentContent.findUniqueOrThrow({
        where: { documentId: mixedPrd.id },
      });
      const after = new Y.Doc();
      Y.applyUpdate(after, afterRow.state);
      expect(JSON.stringify(after.getMap('items').toJSON())).not.toContain(
        '중복금지',
      );
      after.destroy();
    } finally {
      await tenant.project.update({
        where: { id: team.projectDirectId },
        data: {
          settings: {
            agentPlanningWritePolicy: PlanningWritePolicy.enum.direct_all,
            agentDirectEdit: true,
          },
        },
      });
    }
  });
});
