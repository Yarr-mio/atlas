import {
  addPolicyTable,
  addPrdRow,
  ensureSchemaVersion,
  seedPrd,
  selectPolicyTable,
  setPolicyCell,
  setPrdCell,
  updateScreenNode,
} from '@polaris/doc-model';
import { PlanningKind, PolicyColumnRole } from '@polaris/schema';
import { beforeEach, describe, expect, it } from 'vitest';
import * as Y from 'yjs';
import { describeConflicts } from '@/modules/planning-proposal/planning-conflict-reasons.ts';
import {
  type AnyPlanningOp,
  applyPlanningPayload,
  buildOpsPayload,
} from '@/modules/planning-proposal/planning-ops-dispatcher.ts';
import {
  computeProposalTargetHashes,
  detectProposalConflicts,
} from '@/modules/planning-proposal/planning-target-hashes.ts';

const RECT = { x: 0, y: 0, width: 400, height: 300 };
const INTERNAL_NAME = /[a-z]+:|[0-9a-f]{8}/;

let doc: Y.Doc;
beforeEach(() => {
  doc = new Y.Doc();
  ensureSchemaVersion(doc);
});

const apply = (kind: PlanningKind, ...ops: AnyPlanningOp[]) =>
  applyPlanningPayload(doc, buildOpsPayload(kind, ops)).createdIds;

/** ops를 제안한 뒤 change가 일어났을 때의 충돌 안내 */
function reasonsAfter(
  kind: PlanningKind,
  ops: AnyPlanningOp[],
  change: () => void,
): string[] {
  const payload = buildOpsPayload(kind, ops);
  const base = computeProposalTargetHashes(doc, payload);
  change();
  return describeConflicts(doc, detectProposalConflicts(doc, payload, base));
}

describe('충돌 안내는 내부 이름 대신 사람이 읽는 말이다 (#518)', () => {
  it('PRD: 문서 정보 · 절 · 표 행의 이름을 알려 준다', () => {
    seedPrd(doc, { product: 'Atlas' });
    const rowId = addPrdRow(doc, 'functional');
    setPrdCell(doc, { rowId, column: 'title' }, '로그인');
    const goals = (text: string): AnyPlanningOp => ({
      op: 'update_section',
      sectionKey: 'goals',
      mode: 'append',
      text,
    });
    expect(
      reasonsAfter(
        PlanningKind.enum.prd,
        [
          { op: 'set_info', field: 'product', value: 'Polaris' },
          goals('제안한 목표'),
          { op: 'update_row', rowId, cells: { title: '가입' } },
        ],
        () =>
          apply(
            PlanningKind.enum.prd,
            { op: 'set_info', field: 'product', value: '아틀라스' },
            goals('먼저 쓴 목표'),
            { op: 'update_row', rowId, cells: { title: '소셜 로그인' } },
          ),
      ),
    ).toEqual([
      "문서 정보의 '제품명' 칸이 바뀌었습니다",
      expect.stringMatching(/^'.*목표.*' 절이 바뀌었습니다$/),
      "'소셜 로그인' 항목이 바뀌었습니다",
    ]);
  });

  it('정책: 어느 행 · 열의 셀인지 알려 준다', () => {
    const { tableId, rowId } = addPolicyTable(doc, {
      title: '환불',
      at: { x: 0, y: 0 },
    });
    const { id: columnId, title } = selectPolicyTable(doc, tableId)!
      .columns[1]!;
    const place = { rowId: rowId!, columnId };
    const [reason] = reasonsAfter(
      PlanningKind.enum.policy,
      [{ op: 'set_cell', ...place, value: '7일' }],
      () => setPolicyCell(doc, place, '14일'),
    );
    expect(reason).toContain(title);
    expect(reason).toMatch(/셀이 바뀌었습니다$/);
  });

  it.each<[string, (rowId: string, tableId: string) => AnyPlanningOp]>([
    ['행', (rowId) => ({ op: 'delete_row', rowId })],
    ['표', (_rowId, tableId) => ({ op: 'delete_table', tableId })],
  ])(
    '정책: %s 삭제로 셀이 없어지면 행 이름과 함께 지워졌다고 알려 준다',
    (_target, deleteOp) => {
      const table = addPolicyTable(doc, { title: '환불', at: { x: 0, y: 0 } });
      const { tableId } = table;
      const rowId = table.rowId!;
      const column = selectPolicyTable(doc, tableId)!.columns[1]!;
      setPolicyCell(doc, { rowId, columnId: column.id }, '14일');
      expect(
        reasonsAfter(
          PlanningKind.enum.policy,
          [{ op: 'set_cell', rowId, columnId: column.id, value: '7일' }],
          () => apply(PlanningKind.enum.policy, deleteOp(rowId, tableId)),
        ),
      ).toEqual([`'14일 · ${column.title}' 셀이 지워졌습니다`]);
    },
  );

  it('정책: 먼저 지워진 행도 정책명으로 알려 준다', () => {
    const { tableId, rowId } = addPolicyTable(doc, {
      title: '환불',
      at: { x: 0, y: 0 },
    });
    const { columns } = selectPolicyTable(doc, tableId)!;
    columns.forEach(({ id: columnId, role }) =>
      setPolicyCell(
        doc,
        { rowId: rowId!, columnId },
        role === PolicyColumnRole.enum.name ? '환불 기한' : '다른 칸',
      ),
    );
    const deleteRow: AnyPlanningOp = { op: 'delete_row', rowId: rowId! };
    expect(
      reasonsAfter(PlanningKind.enum.policy, [deleteRow], () =>
        apply(PlanningKind.enum.policy, deleteRow),
      ),
    ).toEqual(["'환불 기한' 항목이 지워졌습니다"]);
  });

  it('시작 화면: 이름 없는 프레임도 내부 id를 보이지 않는다', () => {
    const [unnamed, login] = apply(
      PlanningKind.enum.screens,
      { op: 'add_node', type: 'frame', rect: RECT },
      { op: 'add_node', type: 'frame', rect: RECT, name: '로그인' },
    ) as [string, string];
    updateScreenNode(doc, unnamed, { name: '' });
    const designate = (frameId: string): AnyPlanningOp => ({
      op: 'set_start_screen',
      frameId,
    });
    expect(
      reasonsAfter(PlanningKind.enum.screens, [designate(login)], () =>
        apply(PlanningKind.enum.screens, designate(unnamed)),
      ),
    ).toEqual(['시작 화면이 이미 이름 없는 프레임으로 정해졌습니다']);
  });

  it('지운 항목과 이름 없는 항목도 내부 id를 보이지 않는다', () => {
    const [from, to] = apply(
      PlanningKind.enum.ia,
      { op: 'add_node', title: '홈', parentId: null },
      { op: 'add_node', title: '설정', parentId: null },
    ) as [string, string];
    const [linkId] = apply(PlanningKind.enum.ia, {
      op: 'add_link',
      fromId: from,
      toId: to,
    }) as [string];
    const reasons = reasonsAfter(
      PlanningKind.enum.ia,
      [
        { op: 'update_node', nodeId: to, title: '환경 설정' },
        { op: 'update_link', linkId, title: '열기' },
      ],
      () =>
        apply(
          PlanningKind.enum.ia,
          { op: 'update_link', linkId, direction: 'two_way' },
          { op: 'delete_node', nodeId: to },
        ),
    );
    expect(reasons).toContain("'설정' 항목이 지워졌습니다");
    expect(reasons.join('\n')).not.toMatch(INTERNAL_NAME);
  });

  it('지우는 제안: 많은 항목이 바뀌면 몇 개만 적고 나머지는 수로 알린다', () => {
    const [frameId, ...texts] = apply(
      PlanningKind.enum.screens,
      { op: 'add_node', ref: 'f', type: 'frame', rect: RECT, name: '홈' },
      ...Array.from({ length: 8 }, (_, index): AnyPlanningOp => ({
        op: 'add_node',
        type: 'text',
        parentRef: 'f',
        rect: RECT,
        name: `글 ${index + 1}`,
      })),
    ) as [string, ...string[]];
    const reasons = reasonsAfter(
      PlanningKind.enum.screens,
      [{ op: 'delete_nodes', nodeIds: [frameId] }],
      () =>
        apply(
          PlanningKind.enum.screens,
          ...texts.map((nodeId): AnyPlanningOp => ({
            op: 'update_node',
            nodeId,
            rect: { x: 5 },
          })),
        ),
    );
    expect(reasons).toHaveLength(6);
    expect(reasons.at(-1)).toBe('그 밖에 3건이 더 바뀌었습니다');
  });
});
