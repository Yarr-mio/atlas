import { addPrdRow, ensureSchemaVersion, seedPrd } from '@polaris/doc-model';
import {
  AnchorKind,
  DevDocCategory,
  DevDocKind,
  DocumentVariant,
  LinkKind,
  LinkOrigin,
  PlanningKind,
} from '@polaris/schema';
import { randomUUID } from 'node:crypto';
import { expect } from 'vitest';
import * as Y from 'yjs';
import { sha256Hex } from '@/common/crypto/token.ts';
import type { AuthApp } from './auth-app.ts';
import {
  mcpCall,
  parseMcpJson,
  type TeamFixture,
  type UserFixture,
} from './mcp-fixture.ts';
import type { TestDatabase } from './test-database.ts';

const OK = 200;

export const EXPECTED_MCP_TOOLS = [
  'create_comment',
  'create_dev_doc',
  'create_issue',
  'create_qa_bug_comment',
  'create_qa_bug_report_draft',
  'edit_architecture',
  'edit_dev_doc',
  'edit_environment',
  'edit_erd',
  'edit_flow',
  'edit_ia',
  'edit_policy',
  'edit_prd',
  'edit_qa_tc',
  'edit_screen_canvas',
  'edit_screen_specs',
  'get_api_spec',
  'get_changes_since_version',
  'get_context',
  'get_issue',
  'get_links',
  'get_qa_bug_report',
  'get_qa_case',
  'get_qa_completion',
  'get_qa_incident_report',
  'get_team_status',
  'get_work_context',
  'link_items',
  'list_comments',
  'list_dev_docs',
  'list_documents',
  'list_issues',
  'list_my_qa_tasks',
  'list_proposals',
  'list_qa_bug_assignees',
  'list_qa_bug_reports',
  'list_qa_cases',
  'list_qa_incident_reports',
  'list_qa_tc_changes',
  'list_versions',
  'post_status_update',
  'read_dev_doc',
  'read_document',
  'read_qa_tc',
  'record_qa_bug_fix',
  'request_qa_bug_repro',
  'revert_change',
  'search',
  'start_qa_bug_fix',
  'update_issue',
  'update_qa_case',
  'upsert_endpoint',
  'upsert_schema',
  'write_change_note_draft',
];

interface ToolCallEnvelope {
  result?: { isError?: boolean; content?: { type: string; text: string }[] };
}

export async function callMcpTool<T = unknown>(
  auth: AuthApp,
  token: string,
  name: string,
  args: Record<string, unknown> = {},
): Promise<{ isError: boolean; body: T }> {
  const res = await mcpCall(
    auth,
    {
      jsonrpc: '2.0',
      id: 1,
      method: 'tools/call',
      params: { name, arguments: args },
    },
    { authorization: `Bearer ${token}` },
  );
  expect(res.status).toBe(OK);
  const envelope = (await parseMcpJson(res)) as ToolCallEnvelope;
  const text = envelope.result?.content?.[0]?.text ?? '{}';
  return {
    isError: envelope.result?.isError === true,
    body: JSON.parse(text) as T,
  };
}

export interface SeededMcpToolsData {
  prdDocId: string;
  frItemKey: string;
  frAnchorId: string;
  versionId: string;
  branchDevDocId: string;
}

export async function seedMcpToolsData(
  testDb: TestDatabase,
  team: TeamFixture,
  member: UserFixture,
): Promise<SeededMcpToolsData> {
  const tenant = testDb.db.tenant(team.id);
  const prdDoc = await tenant.document.create({
    data: {
      workspaceId: team.id,
      projectId: team.projectDirectId,
      type: PlanningKind.enum.prd,
      ownerId: member.id,
      createdBy: member.id,
    },
  });

  const ydocV1 = new Y.Doc();
  ensureSchemaVersion(ydocV1);
  seedPrd(ydocV1, { docName: 'Polaris PRD', author: '테스터' });
  const stateV1 = new Uint8Array(Y.encodeStateAsUpdate(ydocV1));
  ydocV1.destroy();

  const ver = await tenant.documentVersion.create({
    data: {
      workspaceId: team.id,
      documentId: prdDoc.id,
      label: 'v1.0',
      state: stateV1,
      contentHash: sha256Hex('v1'),
      createdBy: member.id,
    },
  });

  const ydocV2 = new Y.Doc();
  Y.applyUpdate(ydocV2, stateV1);
  const frItemKey = addPrdRow(ydocV2, 'functional', {
    title: 'MCP 통합 검색 기능',
    code: 'FR-01',
    description: 'pg_trgm 기반 통합 검색을 제공한다.',
  });
  const stateV2 = new Uint8Array(Y.encodeStateAsUpdate(ydocV2));
  ydocV2.destroy();

  await tenant.document.update({
    where: { id: prdDoc.id },
    data: { currentVersionId: ver.id },
  });
  await tenant.documentContent.create({
    data: {
      workspaceId: team.id,
      documentId: prdDoc.id,
      state: stateV2,
      contentHash: sha256Hex('v2'),
      schemaVersion: 1,
      size: stateV2.byteLength,
    },
  });

  const branch = await tenant.devBranch.create({
    data: {
      workspaceId: team.id,
      projectId: team.projectDirectId,
      name: 'feat/ATLAS-1',
      slug: 'feat-atlas-1',
      createdBy: member.id,
    },
  });
  const branchDevDoc = await tenant.devDoc.create({
    data: {
      workspaceId: team.id,
      projectId: team.projectDirectId,
      branchId: branch.id,
      kind: 'markdown',
      category: DevDocCategory.enum.design,
      date: new Date('2026-12-24T00:00:00.000Z'),
      slug: 'mcp-search-design',
      fileName: '2026-12-24-mcp-search-design',
      title: 'MCP 검색 설계서',
      createdBy: member.id,
    },
  });

  const devContentDoc = await tenant.document.create({
    data: {
      workspaceId: team.id,
      projectId: team.projectDirectId,
      type: 'dev_doc',
      title: branchDevDoc.title,
      devDocId: branchDevDoc.id,
      variant: DocumentVariant.enum.human,
      createdBy: member.id,
    },
  });
  const mdBody =
    '## 개요\n검색 설계 본문입니다.\n\n## 상세\n세부 내용입니다.\n';
  await tenant.documentContent.create({
    data: {
      workspaceId: team.id,
      documentId: devContentDoc.id,
      state: new Uint8Array([0]),
      contentHash: sha256Hex(mdBody),
      schemaVersion: 1,
      size: 1,
      markdown: mdBody,
    },
  });

  const apiDevDoc = await tenant.devDoc.create({
    data: {
      workspaceId: team.id,
      projectId: team.projectDirectId,
      kind: DevDocKind.enum.api_spec,
      slug: 'api-spec',
      fileName: 'api-spec',
      title: 'API 명세',
      createdBy: member.id,
    },
  });
  const apiStructuredDoc = await tenant.document.create({
    data: {
      workspaceId: team.id,
      projectId: team.projectDirectId,
      type: 'dev_doc',
      title: 'API 명세',
      devDocId: apiDevDoc.id,
      variant: DocumentVariant.enum.structured,
      createdBy: member.id,
    },
  });
  await tenant.documentRender.create({
    data: {
      workspaceId: team.id,
      documentId: apiStructuredDoc.id,
      content: '# API 명세\n\n## GET /health\n- 상태 확인\n',
      sourceUpdatedAt: new Date(),
      outline: [
        {
          itemKey: randomUUID(),
          name: 'GET /health',
          tags: ['system'],
          repoAlias: null,
          table: null,
          from: 9,
          to: 35,
        },
      ],
    },
  });

  const frAnchor = await tenant.anchor.create({
    data: {
      workspaceId: team.id,
      documentId: prdDoc.id,
      itemKey: frItemKey,
      kind: AnchorKind.enum.requirement,
      label: 'MCP 통합 검색 기능',
      code: 'FR-01',
      contentHash: sha256Hex('fr-1'),
    },
  });
  const devAnchor = await tenant.anchor.create({
    data: {
      workspaceId: team.id,
      devDocId: branchDevDoc.id,
      itemKey: branchDevDoc.id,
      kind: AnchorKind.enum.dev_doc,
      label: branchDevDoc.title,
    },
  });
  await tenant.link.create({
    data: {
      workspaceId: team.id,
      sourceAnchorId: frAnchor.id,
      targetAnchorId: devAnchor.id,
      targetDevDocId: branchDevDoc.id,
      targetLabel: branchDevDoc.title,
      kind: LinkKind.enum.trace,
      origin: LinkOrigin.enum.document,
      linkKey: randomUUID(),
    },
  });
  await tenant.document.create({
    data: {
      workspaceId: team.id,
      projectId: team.projectOtherId,
      type: PlanningKind.enum.prd,
      createdBy: member.id,
    },
  });

  return {
    prdDocId: prdDoc.id,
    frItemKey,
    frAnchorId: frAnchor.id,
    versionId: ver.id,
    branchDevDocId: branchDevDoc.id,
  };
}
