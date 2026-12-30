import {
  addPolicyRow,
  addPolicyTable,
  addScreenNode,
  DocShare,
  ensureSchemaVersion,
  selectPolicyTable,
  setPolicyCell,
} from '@polaris/doc-model';
import { PlanningKind, ScreenClickAction } from '@polaris/schema';
import { describe, expect, it, vi } from 'vitest';
import * as Y from 'yjs';
import { planningOpKinds } from '@/modules/planning-proposal/planning-op-changes.ts';
import {
  type AnyPlanningOp,
  buildOpsPayload,
  summarizePlanningPayload,
} from '@/modules/planning-proposal/planning-ops-dispatcher.ts';

const RECT = { x: 0, y: 0, width: 100, height: 40 };

function newDoc(): Y.Doc {
  const doc = new Y.Doc();
  ensureSchemaVersion(doc);
  return doc;
}

const summarize = (doc: Y.Doc, kind: PlanningKind, ops: AnyPlanningOp[]) =>
  summarizePlanningPayload(buildOpsPayload(kind, ops), doc, {
    withDetail: true,
  });

/** 정책명 칸을 채운 행이 rowCount개인 표 */
function policyDoc(rowCount: number) {
  const doc = newDoc();
  const { tableId } = addPolicyTable(doc, {
    title: '환불',
    at: { x: 0, y: 0 },
  });
  for (let count = 1; count < rowCount; count += 1) {
    addPolicyRow(doc, tableId);
  }
  const { columns, rows } = selectPolicyTable(doc, tableId)!;
  const nameColumn = columns[1]!;
  rows.forEach(({ id }, index) =>
    setPolicyCell(
      doc,
      { rowId: id, columnId: nameColumn.id },
      `정책 ${index + 1}`,
    ),
  );
  return { doc, rows, nameColumn };
}

/** 문서 항목 전체를 훑은 횟수 */
function countScans(doc: Y.Doc, run: () => unknown): number {
  const entries = vi.spyOn(doc.getMap(DocShare.Items), 'entries');
  run();
  const { length } = entries.mock.calls;
  entries.mockRestore();
  return length;
}

describe('큰 정책 표에서도 문서를 행마다 다시 읽지 않는다 (#517)', () => {
  const FEW = 2;
  const MANY = 20;

  it('열을 지우는 연산은 이름만으로 판정하고, 펼쳐 볼 내용은 행 수와 상관없이 같은 횟수로 읽는다', () => {
    const [few, many] = [FEW, MANY].map((rowCount) => {
      const { doc, nameColumn } = policyDoc(rowCount);
      const ops: AnyPlanningOp[] = [
        { op: 'delete_column', columnId: nameColumn.id },
      ];
      const payload = buildOpsPayload(PlanningKind.enum.policy, ops);
      expect(countScans(doc, () => planningOpKinds(doc, payload))).toBe(0);
      const [removed] = summarize(doc, PlanningKind.enum.policy, ops);
      expect(removed?.detail?.before).toContain(
        `정책 ${rowCount}: 정책 ${rowCount}`,
      );
      return countScans(doc, () =>
        summarize(doc, PlanningKind.enum.policy, ops),
      );
    });
    expect(many).toBe(few);
  });

  it('여러 행을 지우거나 고치거나 이어도 행 이름은 한 번만 읽는다', () => {
    const { doc, rows, nameColumn } = policyDoc(MANY);
    const columnId = nameColumn.id;
    const toRowId = rows[0]!.id;
    const opsOf: ((rowId: string) => AnyPlanningOp)[] = [
      (rowId) => ({ op: 'delete_row', rowId }),
      (rowId) => ({ op: 'set_cell', rowId, columnId, value: '새 이름' }),
      (rowId) => ({ op: 'add_relation', fromRowId: rowId, toRowId }),
    ];
    for (const opOf of opsOf) {
      const scansOf = (count: number) =>
        countScans(doc, () =>
          summarize(
            doc,
            PlanningKind.enum.policy,
            rows.slice(1, 1 + count).map(({ id }) => opOf(id)),
          ),
        );
      expect(scansOf(MANY - 1)).toBe(scansOf(1));
    }
  });
});

describe('같은 요청에서 만드는 노드끼리의 연결 (#517)', () => {
  it('ref가 있던 화면의 id와 같아도 그 화면은 제 이름으로 보인다', () => {
    const doc = newDoc();
    const login = addScreenNode(doc, {
      type: 'frame',
      parent: null,
      rect: RECT,
      name: '로그인',
    })!;
    const [, child, start] = summarize(doc, PlanningKind.enum.screens, [
      {
        op: 'add_node',
        ref: login,
        type: 'frame',
        rect: RECT,
        name: '로그인 사본',
      },
      {
        op: 'add_node',
        type: 'text',
        parentRef: login,
        rect: RECT,
        text: '환영합니다',
      },
      { op: 'set_start_screen', frameId: login },
    ]);
    expect(child?.detail?.after).toContain('상위: 로그인 사본');
    expect(start?.detail?.after).toBe('시작 화면: 로그인');
  });

  it('ref로 가리킨 상위와 이동할 화면을 이름으로 보인다', () => {
    const [, button, , text] = summarize(newDoc(), PlanningKind.enum.screens, [
      {
        op: 'add_node',
        ref: 'login',
        type: 'frame',
        rect: RECT,
        name: '로그인',
      },
      {
        op: 'add_node',
        type: 'rectangle',
        parentRef: 'login',
        rect: RECT,
        name: '다음',
        clickAction: ScreenClickAction.enum.navigate,
        clickTargetRef: 'next',
      },
      { op: 'add_node', ref: 'next', type: 'frame', rect: RECT },
      {
        op: 'add_node',
        type: 'text',
        parentRef: 'next',
        rect: RECT,
        text: '환영합니다',
      },
    ]);
    expect(button?.detail?.after).toContain('상위: 로그인');
    expect(button?.detail?.after).toContain('이동할 화면: 이름 없는 프레임');
    expect(text?.detail?.after).toContain('상위: 이름 없는 프레임');
  });
});
