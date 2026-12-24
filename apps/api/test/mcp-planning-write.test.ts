import { setPrdCell } from '@polaris/doc-model';
import {
  DOCUMENT_PROPOSAL_OPEN_LIMIT,
  type DocumentProposalList,
  ErrorCode,
  PlanningWritePolicy,
  type VersionStatus,
} from '@polaris/schema';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import * as Y from 'yjs';
import { type AuthApp, startAuthApp } from './support/auth-app.ts';
import {
  createMember,
  createPat,
  createTeam,
  restRequest,
  type TeamFixture,
  type UserFixture,
} from './support/mcp-fixture.ts';
import {
  type PlanningTestSeed,
  seedPlanningFixture,
} from './support/mcp-planning-seed.ts';
import { callMcpTool } from './support/mcp-tools-seed.ts';
import {
  startTestDatabase,
  type TestDatabase,
} from './support/test-database.ts';

const CONTAINER_TIMEOUT_MS = 120_000;
const OK = 200;
const CONFLICT = 409;

let testDb: TestDatabase;
let auth: AuthApp;
let team: TeamFixture;
let member: UserFixture;
let rwToken: string;
let proposeToken: string;
let seed: PlanningTestSeed;

const call = <T = unknown>(
  token: string,
  name: string,
  args: Record<string, unknown> = {},
) => callMcpTool<T>(auth, token, name, args);

beforeAll(async () => {
  testDb = await startTestDatabase();
  auth = await startAuthApp(testDb.databaseUrl);
  const ctx = { testDb, auth };
  team = await createTeam(ctx, 'W14-05 Team');
  member = await createMember(ctx, team, 'member');
  const [rw, propose] = await Promise.all([
    createPat(auth, team, member.cookie, {
      name: 'W14-05 Writer',
      scopes: ['read', 'write'],
    }),
    createPat(auth, team, member.cookie, {
      name: 'W14-05 Proposer',
      scopes: ['read', 'propose'],
    }),
  ]);
  rwToken = rw.token;
  proposeToken = propose.token;
  seed = await seedPlanningFixture(testDb, team, member);
}, CONTAINER_TIMEOUT_MS);

afterAll(async () => {
  await auth.app.close();
  await testDb.stop();
});

describe('W14-05 기획 문서 5종 쓰기 · 제안 엔진 · 혼합 분리 통합 테스트', () => {
  it('propose 스코프는 direct_all 프로젝트에서도 항상 제안으로 저장된다', async () => {
    const res = await call<{
      applied: unknown;
      proposal: { id: string; status: string; opsCount: number } | null;
      policy: string;
    }>(proposeToken, 'edit_prd', {
      projectKey: 'ATLAS',
      intent: 'propose 전용 추가',
      ops: [
        { op: 'add_row', table: 'functional', cells: { title: '새 기능' } },
      ],
    });
    expect(res.isError, JSON.stringify(res.body)).toBe(false);
    expect(res.body.policy).toBe(PlanningWritePolicy.enum.propose_all);
    expect(res.body.applied).toBeNull();
    expect(res.body.proposal?.status).toBe('open');
  });

  it('propose_edits 혼합 요청 분리 · 제안 수락/거절 · 충돌 판정이 동작한다', async () => {
    const tenant = testDb.db.tenant(team.id);
    await tenant.project.update({
      where: { id: team.projectDirectId },
      data: {
        settings: {
          agentPlanningWritePolicy: PlanningWritePolicy.enum.propose_edits,
        },
      },
    });
    const mixed = await call<{
      applied: { opsCount: number; changeId: string | null } | null;
      proposal: { id: string; opsCount: number } | null;
    }>(rwToken, 'edit_prd', {
      projectKey: 'ATLAS',
      intent: '추가+수정 혼합 요청',
      ops: [
        {
          op: 'add_row',
          table: 'functional',
          cells: { title: '바로 반영 행' },
        },
        {
          op: 'update_row',
          rowId: seed.prdRowId,
          cells: { title: '제안 수정 행' },
        },
      ],
    });
    expect(mixed.isError, JSON.stringify(mixed.body)).toBe(false);
    expect(mixed.body.applied?.opsCount).toBe(1);
    expect(mixed.body.proposal?.opsCount).toBe(1);
    const propId = mixed.body.proposal!.id;

    const listBefore = await call<DocumentProposalList>(
      rwToken,
      'list_proposals',
      {
        projectKey: 'ATLAS',
        documentId: seed.prdDocId,
      },
    );
    expect(listBefore.body.items.find((i) => i.id === propId)?.conflicted).toBe(
      false,
    );

    const beforeMutate = await tenant.documentContent.findUniqueOrThrow({
      where: { documentId: seed.prdDocId },
    });
    const mutateDoc = new Y.Doc();
    Y.applyUpdate(mutateDoc, beforeMutate.state);
    setPrdCell(
      mutateDoc,
      { rowId: seed.prdRowId, column: 'title' },
      '사람이 먼저 수정',
    );
    const mutatedState = new Uint8Array(Y.encodeStateAsUpdate(mutateDoc));
    mutateDoc.destroy();
    await tenant.documentContent.update({
      where: { documentId: seed.prdDocId },
      data: { state: mutatedState, size: mutatedState.byteLength },
    });
    const listAfter = await call<DocumentProposalList>(
      rwToken,
      'list_proposals',
      {
        projectKey: 'ATLAS',
        documentId: seed.prdDocId,
      },
    );
    expect(listAfter.body.items.find((i) => i.id === propId)?.conflicted).toBe(
      true,
    );

    const acceptConflict = await restRequest(
      auth,
      `/workspaces/${team.slug}/projects/ATLAS/documents/${seed.prdDocId}/proposals/${propId}/accept`,
      member.cookie,
      { method: 'POST' },
    );
    expect(acceptConflict.status).toBe(CONFLICT);
    expect(((await acceptConflict.json()) as { code: string }).code).toBe(
      ErrorCode.ProposalConflict,
    );

    const rejectRes = await restRequest(
      auth,
      `/workspaces/${team.slug}/projects/ATLAS/documents/${seed.prdDocId}/proposals/${propId}/reject`,
      member.cookie,
      { method: 'POST' },
    );
    expect(rejectRes.status).toBe(OK);
  });

  it('propose_creates는 수정 바로 반영(되돌리기 가능) + 추가 제안으로 분리한다', async () => {
    const res = await call<{
      applied: { opsCount: number; changeId: string | null } | null;
      proposal: { id: string; opsCount: number } | null;
    }>(rwToken, 'edit_ia', {
      projectKey: seed.projectCreatesKey,
      intent: 'IA 수정 반영 + 추가 제안',
      ops: [
        {
          op: 'update_node',
          nodeId: seed.projectCreatesIaRootId,
          title: '변경된 루트',
        },
        {
          op: 'add_node',
          parentId: seed.projectCreatesIaRootId,
          title: '새 메뉴',
        },
      ],
    });
    expect(res.isError, JSON.stringify(res.body)).toBe(false);
    expect(res.body.applied?.opsCount).toBe(1);
    expect(res.body.proposal?.opsCount).toBe(1);

    const acceptRes = await restRequest(
      auth,
      `/workspaces/${team.slug}/projects/${seed.projectCreatesKey}/documents/${seed.projectCreatesIaId}/proposals/${res.body.proposal!.id}/accept`,
      member.cookie,
      { method: 'POST' },
    );
    expect(acceptRes.status).toBe(OK);

    const revertRes = await call(rwToken, 'revert_change', {
      projectKey: seed.projectCreatesKey,
      changeId: res.body.applied!.changeId,
    });
    expect(revertRes.isError, JSON.stringify(revertRes.body)).toBe(false);
  });

  it('direct_all에서 policy · flow · screens 편집, link_items, 변경 노트 초안이 동작한다', async () => {
    const tenant = testDb.db.tenant(team.id);
    await tenant.project.update({
      where: { id: team.projectDirectId },
      data: {
        settings: {
          agentPlanningWritePolicy: PlanningWritePolicy.enum.direct_all,
        },
      },
    });
    const policyRes = await call(rwToken, 'edit_policy', {
      projectKey: 'ATLAS',
      documentId: seed.policyDocId,
      intent: '정책 표 추가',
      ops: [{ op: 'add_table', title: '결제 정책' }],
    });
    expect(policyRes.isError, JSON.stringify(policyRes.body)).toBe(false);

    const flowRes = await call(rwToken, 'edit_flow', {
      projectKey: 'ATLAS',
      documentId: seed.flowDocId,
      intent: '새 흐름 추가',
      ops: [{ op: 'add_flow', title: '결제 흐름' }],
    });
    expect(flowRes.isError, JSON.stringify(flowRes.body)).toBe(false);

    const screensRes = await call(rwToken, 'edit_screen_specs', {
      projectKey: 'ATLAS',
      documentId: seed.screensDocId,
      intent: '디스크립션 추가',
      ops: [
        {
          op: 'add_description',
          targetNodeId: seed.screenNodeId,
          title: '배너',
          body: '프로모션 배너 설명',
        },
      ],
    });
    expect(screensRes.isError, JSON.stringify(screensRes.body)).toBe(false);

    const linkRes = await call<{ created: boolean }>(rwToken, 'link_items', {
      projectKey: 'ATLAS',
      sourceDocumentId: seed.iaDocId,
      sourceItemId: seed.iaRootId,
      targetDocumentId: seed.prdDocId,
      targetItemId: seed.prdRowId,
    });
    expect(linkRes.isError, JSON.stringify(linkRes.body)).toBe(false);
    expect(linkRes.body.created).toBe(true);

    const noteRes = await call(rwToken, 'write_change_note_draft', {
      projectKey: 'ATLAS',
      documentId: seed.prdDocId,
      changeSummary: 'FR 추가 및 정책 연동',
      changeReason: '결제 범위 확정',
    });
    expect(noteRes.isError, JSON.stringify(noteRes.body)).toBe(false);

    const statusRes = await restRequest(
      auth,
      `/workspaces/${team.slug}/projects/ATLAS/documents/${seed.prdDocId}/version-status`,
      member.cookie,
    );
    expect(statusRes.status).toBe(OK);
    const status = (await statusRes.json()) as VersionStatus;
    expect(status.draftChangeSummary).toBe('FR 추가 및 정책 연동');
    expect(status.tagged).toBe(false);
  });

  it('문서당 열린 제안 20개 한도를 초과하면 proposal.limit_exceeded를 반환한다', async () => {
    const tenant = testDb.db.tenant(team.id);
    const currentOpen = await tenant.documentProposal.count({
      where: { documentId: seed.policyDocId, status: 'open' },
    });
    const toCreate = DOCUMENT_PROPOSAL_OPEN_LIMIT - currentOpen;
    for (let i = 0; i < toCreate; i += 1) {
      const res = await call(proposeToken, 'edit_policy', {
        projectKey: 'ATLAS',
        documentId: seed.policyDocId,
        intent: `한도 테스트 ${i + 1}`,
        ops: [{ op: 'add_table', title: `표 ${i + 1}` }],
      });
      expect(res.isError, JSON.stringify(res.body)).toBe(false);
    }
    const overflow = await call<{ code: string }>(proposeToken, 'edit_policy', {
      projectKey: 'ATLAS',
      documentId: seed.policyDocId,
      intent: '21번째 제안',
      ops: [{ op: 'add_table', title: '초과 표' }],
    });
    expect(overflow.isError).toBe(true);
    expect(overflow.body.code).toBe(ErrorCode.ProposalLimitExceeded);
  });
});
