import {
  addPolicyTable,
  selectPolicyTable,
  setPolicyCell,
} from '@polaris/doc-model';
import { ErrorCode } from '@polaris/schema';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { type AuthApp, startAuthApp } from './support/auth-app.ts';
import { connect, waitFor } from './support/collab-client.ts';
import {
  createMember,
  createPat,
  createTeam,
  type UserFixture,
} from './support/mcp-fixture.ts';
import { seedPlanningFixture } from './support/mcp-planning-seed.ts';
import { callMcpTool } from './support/mcp-tools-seed.ts';
import {
  startTestDatabase,
  type TestDatabase,
} from './support/test-database.ts';
import { CONTAINER_TIMEOUT_MS } from './support/timeouts.ts';

const HUMAN_TEXT = '사람이 쓴 글';

let testDb: TestDatabase;
let auth: AuthApp;
let member: UserFixture;
let token: string;
let documentId: string;

beforeAll(async () => {
  testDb = await startTestDatabase();
  auth = await startAuthApp(testDb.databaseUrl);
  const ctx = { testDb, auth };
  const team = await createTeam(ctx, 'W14 Revert Dependents');
  member = await createMember(ctx, team, 'member');
  const seed = await seedPlanningFixture(testDb, team, member);
  documentId = seed.policyDocId;
  const pat = await createPat(auth, team, member.cookie, {
    name: 'Revert PAT',
    scopes: ['read', 'write'],
  });
  token = pat.token;
}, CONTAINER_TIMEOUT_MS);

afterAll(async () => {
  await auth.app.close();
  await testDb.stop();
});

describe('revert_change와 나중에 딸린 내용 (#515)', () => {
  it('AI가 추가한 열에 사람이 글을 썼으면 거절하고, 글을 지우면 되돌린다', async () => {
    const human = await connect(auth.baseUrl, documentId, member.cookie);
    const { tableId, rowId } = addPolicyTable(human.doc, {
      title: '환불 정책',
      at: { x: 0, y: 0 },
    });
    const columnIds = () =>
      selectPolicyTable(human.doc, tableId)!.columns.map(({ id }) => id);
    await waitFor(() => !human.provider.hasUnsyncedChanges);

    const added = await callMcpTool<{
      applied: { changeId: string; createdIds: string[] };
    }>(auth, token, 'edit_policy', {
      projectKey: 'ATLAS',
      documentId,
      intent: '열 추가',
      ops: [{ op: 'add_column', tableId, title: '예외' }],
    });
    expect(added.isError, JSON.stringify(added.body)).toBe(false);
    const { changeId, createdIds } = added.body.applied;
    const cell = { rowId: rowId!, columnId: createdIds[0]! };
    const revert = () =>
      callMcpTool<{ code?: string }>(auth, token, 'revert_change', {
        projectKey: 'ATLAS',
        changeId,
      });

    await waitFor(() => columnIds().includes(cell.columnId));
    setPolicyCell(human.doc, cell, HUMAN_TEXT);
    await waitFor(() => !human.provider.hasUnsyncedChanges);
    const refused = await revert();
    expect(refused.isError).toBe(true);
    expect(refused.body.code).toBe(ErrorCode.DocumentRevertConflict);

    const reader = await connect(auth.baseUrl, documentId, member.cookie);
    const table = selectPolicyTable(reader.doc, tableId)!;
    expect(table.columns.map(({ id }) => id)).toContain(cell.columnId);
    expect(table.rows[0]!.cells[cell.columnId]).toBe(HUMAN_TEXT);
    reader.close();

    setPolicyCell(human.doc, cell, '');
    await waitFor(() => !human.provider.hasUnsyncedChanges);
    const reverted = await revert();
    expect(reverted.isError, JSON.stringify(reverted.body)).toBe(false);
    await waitFor(() => !columnIds().includes(cell.columnId));
    human.close();
  });
});
