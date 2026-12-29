import {
  addIaNode,
  addPolicyTable,
  addPrdRow,
  addScreenNode,
  ensureSchemaVersion,
  prdSectionBody,
  seedPrd,
  selectPolicyTable,
  selectPrdSections,
  setPolicyCell,
  setPrdCell,
} from '@polaris/doc-model';
import {
  type PlanningKind,
  PrdSectionKey,
  ProposalOpKind,
} from '@polaris/schema';
import { describe, expect, it } from 'vitest';
import * as Y from 'yjs';
import {
  type AnyPlanningOp,
  applyPlanningPayload,
  buildOpsPayload,
  summarizePlanningPayload,
} from '@/modules/planning-proposal/planning-ops-dispatcher.ts';

const { create, edit, delete: remove } = ProposalOpKind.enum;
const RECT = { x: 0, y: 0, width: 100, height: 40 };
const SUMMARY_MAX = 120;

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

const apply = (
  doc: Y.Doc,
  kind: PlanningKind,
  ops: readonly AnyPlanningOp[],
): string[] => applyPlanningPayload(doc, buildOpsPayload(kind, ops)).createdIds;

const details = (
  doc: Y.Doc,
  kind: PlanningKind,
  ops: readonly AnyPlanningOp[],
) =>
  summarizePlanningPayload(buildOpsPayload(kind, ops), doc, {
    withDetail: true,
  });

const writeSection = (
  sectionKey: string,
  text: string,
  mode: 'append' | 'replace' = 'append',
): AnyPlanningOp => ({ op: 'update_section', sectionKey, mode, text });

describe('배지 옆 설명은 판정과 맞는다 (#517)', () => {
  it('빈 절은 작성, 내용이 있는 절은 덧붙임 · 교체로 적고 추가에는 이전 내용을 싣지 않는다', () => {
    const doc = newPrd();
    apply(doc, 'prd', [writeSection('goals', '첫 목표')]);
    const summaries = details(doc, 'prd', [
      writeSection('overview', '개요'),
      writeSection('goals', '둘째 목표'),
      writeSection('goals', '새 목표', 'replace'),
      writeSection('goals', '', 'replace'),
    ]);
    expect(summaries.map(({ opKind, label }) => [opKind, label])).toEqual([
      [create, 'PRD 절 작성'],
      [edit, 'PRD 절에 내용 덧붙임'],
      [edit, 'PRD 절 교체'],
      [remove, 'PRD 절 내용 삭제'],
    ]);
    expect(summaries[0]).not.toHaveProperty('before');
  });
});

describe('펼쳐 볼 전체 내용 (#517)', () => {
  it('120자가 넘고 여러 줄이어도 자르지 않고, 덧붙이면 기존 내용까지 후에 담는다', () => {
    const doc = newPrd();
    const existing = `첫 줄\n${'가'.repeat(SUMMARY_MAX)}`;
    const added = `- 하나\n- 둘\n${'나'.repeat(SUMMARY_MAX)}`;
    apply(doc, 'prd', [writeSection('goals', existing)]);
    const [summary] = details(doc, 'prd', [writeSection('goals', added)]);
    expect(summary?.after?.length).toBeLessThanOrEqual(SUMMARY_MAX);
    expect(summary?.detail).toEqual({
      before: existing,
      after: `${existing}\n${added}`,
    });
  });

  it('한 제안이 같은 절에 여러 번 덧붙이면 앞의 내용까지 이어 보인다', () => {
    const doc = newPrd();
    const summaries = details(doc, 'prd', [
      writeSection('goals', '하나'),
      writeSection('goals', '둘'),
    ]);
    expect(summaries.map(({ opKind, detail }) => [opKind, detail])).toEqual([
      [create, { before: null, after: '하나' }],
      [create, { before: null, after: '하나\n둘' }],
    ]);
  });

  it('목록 서식이 있던 절은 목록 모양을 지킨다', () => {
    const doc = newPrd();
    const section = selectPrdSections(doc).find(
      ({ key }) => key === PrdSectionKey.enum.goals,
    )!;
    const list = new Y.XmlElement('bullet_list');
    const listItem = new Y.XmlElement('list_item');
    const paragraph = new Y.XmlElement('paragraph');
    paragraph.insert(0, [new Y.XmlText('기존 항목')]);
    listItem.insert(0, [paragraph]);
    list.insert(0, [listItem]);
    prdSectionBody(doc, section.id)!.insert(0, [list]);
    const [summary] = details(doc, 'prd', [writeSection('goals', '새 줄')]);
    expect(summary?.detail).toEqual({
      before: '• 기존 항목',
      after: '• 기존 항목\n새 줄',
    });
  });

  it('칸이 여럿이면 바뀌는 칸만 이름을 붙여 적고, 추가는 후만 · 삭제는 전만 담는다', () => {
    const doc = newPrd();
    const rowId = addPrdRow(doc, 'functional');
    setPrdCell(doc, { rowId, column: 'title' }, '로그인');
    setPrdCell(doc, { rowId, column: 'priority' }, '높음');
    const summaries = details(doc, 'prd', [
      {
        op: 'update_row',
        rowId,
        cells: { title: '가입', description: '이메일로', priority: '높음' },
      },
      { op: 'add_row', table: 'functional', cells: { title: '검색' } },
      { op: 'delete_row', rowId },
    ]);
    expect(summaries.map(({ detail }) => detail)).toEqual([
      { before: '기능: 로그인', after: '기능: 가입\n설명: 이메일로' },
      { before: null, after: '기능: 검색' },
      {
        before: expect.stringContaining('우선순위: 높음') as string,
        after: null,
      },
    ]);
  });

  it('흐름을 지우면 함께 지워지는 단계까지 담고, 요약만 부르면 담지 않는다', () => {
    const doc = newDoc();
    const [flowId] = apply(doc, 'flow', [
      { op: 'add_flow', title: '가입' },
    ]) as [string];
    apply(doc, 'flow', [
      { op: 'add_step', flowId, stepType: 'screen', title: '정보 입력' },
    ]);
    const ops: AnyPlanningOp[] = [{ op: 'delete_flow', flowId }];
    expect(details(doc, 'flow', ops)[0]?.detail).toEqual({
      before: '이름: 가입\n단계: 시작\n단계: 정보 입력',
      after: null,
    });
    expect(
      summarizePlanningPayload(buildOpsPayload('flow', ops), doc)[0],
    ).not.toHaveProperty('detail');
  });

  it('IA의 구분은 화면에서 쓰는 이름으로 적는다', () => {
    const doc = newDoc();
    const nodeId = addIaNode(doc, { parent: null, title: '홈' })!;
    const [node] = details(doc, 'ia', [
      { op: 'update_node', nodeId, title: '메인', kind: 'detail' },
    ]);
    expect(node?.detail?.after).toBe('이름: 메인\n구분: 세부 항목');
  });

  it('정책 셀은 줄바꿈을 지키고, 표를 지우면 열과 행 내용까지 담는다', () => {
    const doc = newDoc();
    const { tableId, rowId } = addPolicyTable(doc, {
      title: '환불',
      at: { x: 0, y: 0 },
    });
    const column = selectPolicyTable(doc, tableId)!.columns[1]!;
    const cell = { rowId: rowId!, columnId: column.id };
    setPolicyCell(doc, cell, '첫 줄\n둘째 줄');
    const [changed, removed] = details(doc, 'policy', [
      { op: 'set_cell', ...cell, value: '새 글' },
      { op: 'delete_table', tableId },
    ]);
    expect(changed).toMatchObject({
      targetLabel: `첫 줄 둘째 줄 · ${column.title}`,
      before: '첫 줄 둘째 줄',
      detail: { before: '첫 줄\n둘째 줄', after: '새 글' },
    });
    const { before } = removed!.detail!;
    expect(before).toContain('표 이름: 환불');
    expect(before).toContain(column.title);
    expect(before).toContain('첫 줄');
  });

  it('화면 설계는 속성 이름을 붙이고, 프레임을 지우면 안의 노드까지 담는다', () => {
    const doc = newDoc();
    const frame = addScreenNode(doc, {
      type: 'frame',
      parent: null,
      rect: RECT,
      name: '홈',
    })!;
    addScreenNode(doc, {
      type: 'text',
      parent: frame,
      rect: RECT,
      text: '환영합니다',
    });
    const [moved, removed] = details(doc, 'screens', [
      { op: 'update_node', nodeId: frame, rect: { x: 50 } },
      { op: 'delete_nodes', nodeIds: [frame] },
    ]);
    expect(moved?.detail).toEqual({ before: 'X: 0', after: 'X: 50' });
    expect(removed?.detail).toEqual({
      before: '프레임: 홈\n텍스트: 환영합니다',
      after: null,
    });
  });
});
