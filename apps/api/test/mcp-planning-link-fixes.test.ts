import { ensureSchemaVersion, seedPrd } from '@polaris/doc-model';
import { DevDocKind, ErrorCode, PlanningKind } from '@polaris/schema';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import * as Y from 'yjs';
import { sha256Hex } from '@/common/crypto/token.ts';
import { type AuthApp, startAuthApp } from './support/auth-app.ts';
import {
  createMember,
  createPat,
  createTeam,
  type TeamFixture,
} from './support/mcp-fixture.ts';
import { callMcpTool } from './support/mcp-tools-seed.ts';
import {
  startTestDatabase,
  type TestDatabase,
} from './support/test-database.ts';

const CONTAINER_TIMEOUT_MS = 120_000;

let testDb: TestDatabase;
let auth: AuthApp;
let team: TeamFixture;
let directToken: string;
let proposeOnlyToken: string;
let prdId: string;
let policyId: string;

const call = <T = unknown>(
  token: string,
  name: string,
  args: Record<string, unknown> = {},
) => callMcpTool<T>(auth, token, name, args);

beforeAll(async () => {
  testDb = await startTestDatabase();
  auth = await startAuthApp(testDb.databaseUrl);
  const ctx = { testDb, auth };
  team = await createTeam(ctx, 'W14-05 Link Fixes');
  const member = await createMember(ctx, team, 'member');
  const [direct, propOnly] = await Promise.all([
    createPat(auth, team, member.cookie, {
      name: 'Direct',
      scopes: ['read', 'write'],
    }),
    createPat(auth, team, member.cookie, {
      name: 'ProposeOnly',
      scopes: ['read', 'propose'],
    }),
  ]);
  directToken = direct.token;
  proposeOnlyToken = propOnly.token;

  const tenant = testDb.db.tenant(team.id);
  const [prd, policy] = await Promise.all([
    tenant.document.create({
      data: {
        workspaceId: team.id,
        projectId: team.projectDirectId,
        type: PlanningKind.enum.prd,
        createdBy: member.id,
      },
    }),
    tenant.document.create({
      data: {
        workspaceId: team.id,
        projectId: team.projectDirectId,
        type: PlanningKind.enum.policy,
        createdBy: member.id,
      },
    }),
  ]);
  prdId = prd.id;
  policyId = policy.id;

  const doc = new Y.Doc();
  ensureSchemaVersion(doc);
  seedPrd(doc, { product: '초기제품', author: '효찬' });
  const state = new Uint8Array(Y.encodeStateAsUpdate(doc));
  doc.destroy();
  await tenant.documentContent.create({
    data: {
      workspaceId: team.id,
      documentId: prdId,
      state,
      contentHash: sha256Hex(`seed-${prdId}`),
      schemaVersion: 1,
      size: state.byteLength,
    },
  });
}, CONTAINER_TIMEOUT_MS);

afterAll(async () => {
  await auth.app.close();
  await testDb.stop();
});

describe('W14-05 link_items 권한 및 출발 문서 검증 (#15 #23)', () => {
  it('propose 전용 토큰과 개발 문서 출발 link_items를 차단한다', async () => {
    const scopeDenied = await call<{ code: string }>(
      proposeOnlyToken,
      'link_items',
      {
        projectKey: 'ATLAS',
        sourceDocumentId: prdId,
        sourceItemId: randomUUID(),
        targetDocumentId: policyId,
        targetItemId: randomUUID(),
      },
    );
    expect(scopeDenied.body.code).toBe('agent.scope_insufficient');

    const epRes = await call<{ endpointId: string }>(
      directToken,
      'upsert_endpoint',
      { projectKey: 'ATLAS', method: 'get', path: '/api/link-test' },
    );
    const tenant = testDb.db.tenant(team.id);
    const apiDoc = await tenant.document.findFirstOrThrow({
      where: {
        projectId: team.projectDirectId,
        devDoc: { kind: DevDocKind.enum.api_spec },
      },
      select: { id: true, content: { select: { contentHash: true } } },
    });
    const devSourceRes = await call<{ code: string }>(
      directToken,
      'link_items',
      {
        projectKey: 'ATLAS',
        sourceDocumentId: apiDoc.id,
        sourceItemId: epRes.body.endpointId,
        targetDocumentId: prdId,
        targetItemId: randomUUID(),
      },
    );
    expect(devSourceRes.body.code).toBe(ErrorCode.DocumentValidationFailed);
    const apiAfter = await tenant.documentContent.findUnique({
      where: { documentId: apiDoc.id },
      select: { contentHash: true },
    });
    expect(apiAfter?.contentHash).toBe(apiDoc.content?.contentHash);
  });
});
