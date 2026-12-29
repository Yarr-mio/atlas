import {
  addIaNode,
  addPrdRow,
  addScreenNode,
  ensureSchemaVersion,
  seedFlow,
  seedIa,
  seedPrd,
  setPrdCell,
} from '@polaris/doc-model';
import { PlanningKind, PlanningWritePolicy } from '@polaris/schema';
import * as Y from 'yjs';
import type { TeamFixture, UserFixture } from './mcp-fixture.ts';
import type { TestDatabase } from './test-database.ts';

export interface PlanningTestSeed {
  prdDocId: string;
  iaDocId: string;
  policyDocId: string;
  flowDocId: string;
  screensDocId: string;
  prdRowId: string;
  iaRootId: string;
  screenNodeId: string;
  projectCreatesKey: string;
  projectCreatesIaId: string;
  projectCreatesIaRootId: string;
}

async function seedDoc(
  ctx: { testDb: TestDatabase; teamId: string; userId: string },
  spec: {
    projectId: string;
    kind: PlanningKind;
    title: string;
    build: (doc: Y.Doc) => void;
  },
): Promise<string> {
  const tenant = ctx.testDb.db.tenant(ctx.teamId);
  const created = await tenant.document.create({
    data: {
      workspaceId: ctx.teamId,
      projectId: spec.projectId,
      type: spec.kind,
      title: spec.title,
      createdBy: ctx.userId,
    },
    select: { id: true },
  });
  const doc = new Y.Doc();
  ensureSchemaVersion(doc);
  spec.build(doc);
  const state = new Uint8Array(Y.encodeStateAsUpdate(doc));
  doc.destroy();
  await tenant.documentContent.create({
    data: {
      workspaceId: ctx.teamId,
      documentId: created.id,
      state,
      schemaVersion: 1,
      size: state.byteLength,
    },
  });
  return created.id;
}

export async function seedPlanningFixture(
  testDb: TestDatabase,
  team: TeamFixture,
  member: UserFixture,
): Promise<PlanningTestSeed> {
  const tenant = testDb.db.tenant(team.id);
  let prdRowId = '';
  let iaRootId = '';
  let screenNodeId = '';
  let projectCreatesIaRootId = '';
  const put = (
    projectId: string,
    kind: PlanningKind,
    title: string,
    build: (doc: Y.Doc) => void,
  ) =>
    seedDoc(
      { testDb, teamId: team.id, userId: member.id },
      { projectId, kind, title, build },
    );

  const prdDocId = await put(
    team.projectDirectId,
    PlanningKind.enum.prd,
    'PRD',
    (doc) => {
      seedPrd(doc, {
        product: 'Atlas',
        author: '테스터',
        writtenOn: '2026-12-24',
      });
      prdRowId = addPrdRow(doc, 'functional');
      setPrdCell(doc, { rowId: prdRowId, column: 'title' }, '초기 기능');
    },
  );
  await tenant.anchor.create({
    data: {
      workspaceId: team.id,
      documentId: prdDocId,
      itemKey: prdRowId,
      kind: 'requirement',
      code: 'FR-01',
      label: '초기 기능',
      contentHash: 'hash-initial',
    },
  });
  const iaDocId = await put(
    team.projectDirectId,
    PlanningKind.enum.ia,
    'IA',
    (doc) => {
      seedIa(doc, 'Atlas');
      iaRootId = addIaNode(doc, {
        parent: null,
        title: '메인',
        kind: 'service',
      })!;
    },
  );
  const policyDocId = await put(
    team.projectDirectId,
    PlanningKind.enum.policy,
    'Policy',
    () => {},
  );
  const flowDocId = await put(
    team.projectDirectId,
    PlanningKind.enum.flow,
    'Flow',
    (doc) => {
      seedFlow(doc);
    },
  );
  const screensDocId = await put(
    team.projectDirectId,
    PlanningKind.enum.screens,
    'Screens',
    (doc) => {
      screenNodeId = addScreenNode(doc, {
        type: 'frame',
        parent: null,
        name: '홈 화면',
        rect: { x: 0, y: 0, width: 390, height: 844 },
      })!;
    },
  );
  const projectCreatesKey = 'CREATES';
  const projCreates = await tenant.project.create({
    data: {
      workspaceId: team.id,
      key: projectCreatesKey,
      name: 'Creates Policy',
      settings: {
        agentPlanningWritePolicy: PlanningWritePolicy.enum.propose_creates,
      },
    },
    select: { id: true },
  });
  const projectCreatesIaId = await put(
    projCreates.id,
    PlanningKind.enum.ia,
    'IA',
    (doc) => {
      projectCreatesIaRootId = addIaNode(doc, {
        parent: null,
        title: '루트',
        kind: 'service',
      })!;
    },
  );
  return {
    prdDocId,
    iaDocId,
    policyDocId,
    flowDocId,
    screensDocId,
    prdRowId,
    iaRootId,
    screenNodeId,
    projectCreatesKey,
    projectCreatesIaId,
    projectCreatesIaRootId,
  };
}
