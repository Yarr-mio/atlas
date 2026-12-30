import {
  addIaNode,
  addPolicyTable,
  addPrdRow,
  addScreenNode,
  ensureSchemaVersion,
  seedPrd,
  selectPolicyTable,
  setPolicyCell,
  setPrdCell,
} from '@polaris/doc-model';
import { type PlanningKind, ProposalOpKind } from '@polaris/schema';
import { describe, expect, it } from 'vitest';
import * as Y from 'yjs';
import { planningOpKinds } from '@/modules/planning-proposal/planning-op-changes.ts';
import {
  type AnyPlanningOp,
  applyPlanningPayload,
  buildOpsPayload,
} from '@/modules/planning-proposal/planning-ops-dispatcher.ts';

const { create, edit, delete: remove } = ProposalOpKind.enum;
const RECT = { x: 0, y: 0, width: 100, height: 40 };

function newDoc(): Y.Doc {
  const doc = new Y.Doc();
  ensureSchemaVersion(doc);
  return doc;
}

function newPrd(): Y.Doc {
  const doc = newDoc();
  seedPrd(doc, { product: 'Atlas' });
  return doc;
}

const kindsOf = (
  doc: Y.Doc,
  kind: PlanningKind,
  ops: readonly AnyPlanningOp[],
) => planningOpKinds(doc, buildOpsPayload(kind, ops));

const apply = (
  doc: Y.Doc,
  kind: PlanningKind,
  ops: readonly AnyPlanningOp[],
): string[] => applyPlanningPayload(doc, buildOpsPayload(kind, ops)).createdIds;

const writeSection = (
  sectionKey: string,
  text: string,
  mode: 'append' | 'replace' = 'append',
): AnyPlanningOp => ({ op: 'update_section', sectionKey, mode, text });

describe('추가 · 수정 · 삭제는 대상의 이전 상태로 가른다 (#517)', () => {
  it('PRD: 빈 절 · 빈 문서 정보 · 빈 칸을 채우면 추가, 있던 내용을 바꾸면 수정, 비우면 삭제', () => {
    const doc = newPrd();
    apply(doc, 'prd', [writeSection('goals', '첫 목표')]);
    const rowId = addPrdRow(doc, 'functional');
    setPrdCell(doc, { rowId, column: 'title' }, '로그인');

    expect(
      kindsOf(doc, 'prd', [
        writeSection('overview', '개요'),
        writeSection('overview', '개요', 'replace'),
        writeSection('scope', '범위'),
        writeSection('goals', '둘째 목표'),
        writeSection('goals', '새 목표', 'replace'),
        writeSection('goals', '', 'replace'),
        { op: 'set_info', field: 'reviewer', value: '검토자' },
        { op: 'set_info', field: 'product', value: 'Polaris' },
        { op: 'update_row', rowId, cells: { description: '설명' } },
        { op: 'update_row', rowId, cells: { title: '가입' } },
        {
          op: 'update_row',
          rowId,
          cells: { title: '가입', description: '설명' },
        },
        { op: 'add_row', table: 'functional' },
        { op: 'delete_row', rowId },
      ]),
    ).toEqual([
      create,
      create,
      create,
      edit,
      edit,
      remove,
      create,
      edit,
      create,
      edit,
      edit,
      create,
      remove,
    ]);
  });

  it('정책: 빈 셀을 채우면 추가, 있던 셀을 바꾸면 수정, 비우면 삭제', () => {
    const doc = newDoc();
    const { tableId, rowId } = addPolicyTable(doc, {
      title: '환불',
      at: { x: 0, y: 0 },
    });
    const columns = selectPolicyTable(doc, tableId)!.columns;
    const filled = columns[0]!;
    const blank = columns[1]!;
    setPolicyCell(doc, { rowId: rowId!, columnId: filled.id }, 'POL-1');
    const cell = (columnId: string, value: string): AnyPlanningOp => ({
      op: 'set_cell',
      rowId: rowId!,
      columnId,
      value,
    });
    expect(
      kindsOf(doc, 'policy', [
        cell(blank.id, '7일 이내'),
        cell(filled.id, 'POL-2'),
        cell(filled.id, ''),
        { op: 'update_table', tableId, title: '교환' },
        { op: 'rename_column', columnId: blank.id, title: '기준' },
      ]),
    ).toEqual([create, edit, remove, edit, edit]);
  });

  it('IA: 이름 없는 연결에 이름을 달면 추가, 구분 · 방향 같은 속성만 바꾸면 수정', () => {
    const doc = newDoc();
    const a = addIaNode(doc, { parent: null, title: '홈' })!;
    const b = addIaNode(doc, { parent: null, title: '설정' })!;
    const [linkId] = apply(doc, 'ia', [
      { op: 'add_link', fromId: a, toId: b },
    ]) as [string];
    expect(
      kindsOf(doc, 'ia', [
        { op: 'update_link', linkId, title: '설정 열기' },
        { op: 'update_link', linkId, direction: 'two_way' },
        { op: 'update_node', nodeId: a, title: '메인' },
        { op: 'update_node', nodeId: a, kind: 'detail' },
        { op: 'delete_node', nodeId: a },
      ]),
    ).toEqual([create, edit, edit, edit, remove]);
  });

  it('흐름: 빈 목적 · 빈 연결선 텍스트를 채우면 추가, 있던 이름을 함께 바꾸면 수정', () => {
    const doc = newDoc();
    const [flowId] = apply(doc, 'flow', [
      { op: 'add_flow', title: '가입' },
    ]) as [string];
    const [from, to] = apply(doc, 'flow', [
      { op: 'add_step', flowId, stepType: 'screen', title: '입력' },
      { op: 'add_step', flowId, stepType: 'screen', title: '완료' },
    ]) as [string, string];
    const [edgeId] = apply(doc, 'flow', [
      { op: 'add_edge', fromStepId: from, toStepId: to },
    ]) as [string];
    expect(
      kindsOf(doc, 'flow', [
        { op: 'update_flow', flowId, purpose: '계정 만들기' },
        { op: 'update_flow', flowId, title: '회원 가입', purpose: '계정' },
        { op: 'update_label', itemId: edgeId, label: '확인' },
        { op: 'update_label', itemId: from, label: '정보 입력' },
        { op: 'delete_items', itemIds: [from] },
      ]),
    ).toEqual([create, edit, create, edit, remove]);
  });

  it('화면 설계: 빈 글 · 클릭 동작을 채우면 추가, 위치 · 모양이나 있던 내용을 바꾸면 수정', () => {
    const doc = newDoc();
    const frame = addScreenNode(doc, {
      type: 'frame',
      parent: null,
      rect: RECT,
      name: '홈',
    })!;
    const text = addScreenNode(doc, {
      type: 'text',
      parent: frame,
      rect: RECT,
      text: '',
    })!;
    const [descriptionId, featureId] = apply(doc, 'screens', [
      { op: 'add_description', targetNodeId: text, title: '제목', body: '' },
      { op: 'add_feature', targetId: frame, fields: { name: '검색' } },
    ]) as [string, string];
    const click = (action: 'back' | 'none'): AnyPlanningOp => ({
      op: 'set_click_action',
      nodeId: text,
      action,
    });
    expect(
      kindsOf(doc, 'screens', [
        { op: 'update_node', nodeId: text, patch: { text: '환영합니다' } },
        { op: 'update_node', nodeId: text, patch: { fill: '#111111' } },
        {
          op: 'update_node',
          nodeId: text,
          rect: { x: 10 },
          patch: { text: '환영합니다' },
        },
        { op: 'update_description', descriptionId, body: '설명' },
        { op: 'update_description', descriptionId, title: '새 제목' },
        { op: 'update_feature', featureId, fields: { trigger: '입력' } },
        { op: 'update_feature', featureId, fields: { name: '통합 검색' } },
        click('back'),
        { op: 'move_node', nodeId: text, parent: null },
      ]),
    ).toEqual([create, edit, edit, create, edit, create, edit, create, edit]);

    apply(doc, 'screens', [click('back')]);
    expect(
      kindsOf(doc, 'screens', [
        {
          op: 'set_click_action',
          nodeId: text,
          action: 'navigate',
          target: frame,
        },
        click('none'),
      ]),
    ).toEqual([edit, remove]);
  });

  it('시작 화면: 없을 때 정하면 추가, 있는 것을 바꾸면 수정, 해제하면 삭제 (#518)', () => {
    const doc = newDoc();
    const frame = (name: string) =>
      addScreenNode(doc, { type: 'frame', parent: null, rect: RECT, name })!;
    const [home, login] = [frame('홈'), frame('로그인')];
    const designate = (frameId: string | null): AnyPlanningOp => ({
      op: 'set_start_screen',
      frameId,
    });
    const newStart: AnyPlanningOp = {
      op: 'add_node',
      type: 'frame',
      rect: RECT,
      start: true,
    };
    expect(kindsOf(doc, 'screens', [designate(home), newStart])).toEqual([
      create,
      create,
    ]);

    apply(doc, 'screens', [designate(home)]);
    expect(
      kindsOf(doc, 'screens', [designate(login), newStart, designate(null)]),
    ).toEqual([edit, edit, remove]);
  });
});
