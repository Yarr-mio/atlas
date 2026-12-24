import {
  addPrdRow,
  addScreenNode,
  devDocTarget,
  ensureSchemaVersion,
  linkItems,
  setPrdCell,
} from '@polaris/doc-model';
import type {
  DevLinkList,
  FixedDevDocKind,
  PlanningKind,
  PlanningLinkList,
} from '@polaris/schema';
import { expect } from 'vitest';
import * as Y from 'yjs';
import type { StoreTarget } from '@/modules/document/collab-context.ts';
import { DocumentStoreService } from '@/modules/document/document-store.service.ts';
import { callProject, freshProject } from './dev-doc-fixture.ts';
import { OK, type QaCaseFixture } from './qa-case-fixture.ts';

const FRAME = { x: 0, y: 0, width: 390, height: 844 };
const BOX = { x: 24, y: 612, width: 292, height: 44 };

/** 기획 문서 하나와 그 Y.Doc. save로 저장 트랜잭션(검증 → 상태 저장 → 투영)을 돈다 */
export interface PlanningDraft {
  target: StoreTarget;
  documentId: string;
  doc: Y.Doc;
  save(): Promise<void>;
}

export async function planningDraft(
  f: QaCaseFixture,
  key: string,
  type: PlanningKind,
): Promise<PlanningDraft> {
  const { id: documentId, projectId } = await f.testDb.db
    .tenant(f.workspaceId)
    .document.findFirstOrThrow({ where: { type, project: { key } } });
  const target: StoreTarget = {
    workspaceId: f.workspaceId,
    projectId,
    documentId,
    documentType: type,
  };
  return draftOf(f, target);
}

function draftOf(f: QaCaseFixture, target: StoreTarget): PlanningDraft {
  const doc = new Y.Doc();
  ensureSchemaVersion(doc);
  return {
    target,
    documentId: target.documentId,
    doc,
    async save() {
      const store = f.auth.app.get(DocumentStoreService);
      await expect(store.store(target, doc)).resolves.toEqual({ ok: true });
    },
  };
}

/** 프로젝트의 API 명세 · ERD 한 장. 저장은 planningDraft와 같다 */
export async function fixedDraft(
  f: QaCaseFixture,
  key: string,
  kind: FixedDevDocKind,
): Promise<PlanningDraft & { devDocId: string }> {
  const document = await f.testDb.db
    .tenant(f.workspaceId)
    .document.findFirstOrThrow({
      where: { variant: 'structured', devDoc: { kind, project: { key } } },
      select: { id: true, projectId: true, type: true, devDocId: true },
    });
  const draft = draftOf(f, {
    workspaceId: f.workspaceId,
    projectId: document.projectId,
    documentId: document.id,
    documentType: document.type,
    fixedKind: kind,
  });
  return { ...draft, devDocId: document.devDocId! };
}

/** FR 행 하나. 항목 키 */
export function addFr({ doc }: PlanningDraft, title: string): string {
  const id = addPrdRow(doc, 'functional');
  setPrdCell(doc, { rowId: id, column: 'title' }, title);
  return id;
}

/** 최상위 프레임(화면)과 그 안의 상자(화면 요소) */
export function addScreen({ doc }: PlanningDraft, name: string) {
  const screen = addScreenNode(doc, {
    type: 'frame',
    parent: null,
    rect: FRAME,
    name,
  });
  const element = addScreenNode(doc, {
    type: 'frame',
    parent: screen,
    rect: BOX,
    name: `${name} 안쪽`,
  });
  if (screen === null || element === null) {
    throw new Error('프레임을 만들지 못했다');
  }
  return { screen, element };
}

/** 새 프로젝트의 PRD에 FR 하나 */
export async function projectWithFr(f: QaCaseFixture, prefix: string) {
  const key = await freshProject(f, prefix);
  const prd = await planningDraft(f, key, 'prd');
  const itemKey = addFr(prd, '공고 저장');
  await prd.save();
  return { key, prd, itemKey, item: { documentId: prd.documentId, itemKey } };
}

/** 기획 항목 → 개발 문서 추적 연결 */
export function linkDevDoc(
  { doc }: PlanningDraft,
  source: string,
  devDocId: string,
): void {
  linkItems(doc, { source, ...devDocTarget(devDocId) });
}

export function callDevLinks(
  f: QaCaseFixture,
  key: string,
  documentId: string,
  cookie = f.member.cookie,
): Promise<Response> {
  return callProject(f, `${key}/dev-links?documentId=${documentId}`, cookie);
}

export async function devLinks(
  f: QaCaseFixture,
  key: string,
  documentId: string,
): Promise<DevLinkList['items']> {
  const response = await callDevLinks(f, key, documentId);
  expect(response.status).toBe(OK);
  return ((await response.json()) as DevLinkList).items;
}

export interface AssignRequest {
  documentId: string;
  itemKey: string;
  userId: string | null;
}

export function callAssign(
  f: QaCaseFixture,
  key: string,
  { documentId, itemKey, userId }: AssignRequest,
  cookie = f.member.cookie,
): Promise<Response> {
  return callProject(
    f,
    `${key}/dev-links/${documentId}/items/${itemKey}/assignee`,
    cookie,
    { method: 'PUT', body: { userId } },
  );
}

export interface PlanningLinkRequest {
  method?: string;
  body?: unknown;
  cookie?: string;
}

export function callPlanningLinks(
  f: QaCaseFixture,
  key: string,
  devDocId: string,
  { cookie = f.member.cookie, ...init }: PlanningLinkRequest = {},
): Promise<Response> {
  return callProject(
    f,
    `${key}/dev-docs/${devDocId}/planning-links`,
    cookie,
    init,
  );
}

export async function planningLinks(
  f: QaCaseFixture,
  key: string,
  devDocId: string,
): Promise<PlanningLinkList['items']> {
  const response = await callPlanningLinks(f, key, devDocId);
  expect(response.status).toBe(OK);
  return ((await response.json()) as PlanningLinkList).items;
}
