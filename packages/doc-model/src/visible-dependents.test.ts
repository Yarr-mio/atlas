import { describe, expect, it } from 'vitest';
import * as Y from 'yjs';
import { deleteItem } from './commands.ts';
import { addFlow, addFlowEdge, addFlowStep } from './flow-commands.ts';
import { addIaNode } from './ia-node-commands.ts';
import { setPolicyCell } from './policy-cell-commands.ts';
import { addPolicyColumn } from './policy-column-commands.ts';
import { addPolicyRow, addPolicyTable } from './policy-table-commands.ts';
import { addScreenDescription } from './screens-description-commands.ts';
import { setScreenClickAction } from './screens-click.ts';
import { setup } from './screens-test-fixture.ts';
import { visibleDependents } from './visible-dependents.ts';

const AT = { x: 0, y: 0 };

function policyTable() {
  const doc = new Y.Doc();
  const { tableId, rowId } = addPolicyTable(doc, { title: '표', at: AT });
  return { doc, tableId, rowId: rowId! };
}

const dependents = (doc: Y.Doc, ...ids: string[]) =>
  visibleDependents(doc, new Set(ids));

describe('항목이 없어지면 함께 보이지 않게 되는 항목', () => {
  it('표에는 그 표의 행과 열이 딸린다', () => {
    const { doc, tableId } = policyTable();
    const before = dependents(doc, tableId);
    const added = addPolicyRow(doc, tableId)!;
    expect(dependents(doc, tableId)).toEqual([...before, added]);
  });

  it('열에는 그 열에 글이 있는 행만 딸린다', () => {
    const { doc, tableId, rowId } = policyTable();
    const columnId = addPolicyColumn(doc, tableId, '새 열')!;
    expect(dependents(doc, columnId)).toEqual([]);
    setPolicyCell(doc, { rowId, columnId }, '사람이 쓴 글');
    expect(dependents(doc, columnId)).toEqual([rowId]);
    setPolicyCell(doc, { rowId, columnId }, '');
    expect(dependents(doc, columnId)).toEqual([]);
  });

  it('흐름에는 단계가, 단계에는 연결선이 딸린다', () => {
    const doc = new Y.Doc();
    const flowId = addFlow(doc);
    const [start] = dependents(doc, flowId);
    const stepId = addFlowStep(doc, { flowId, stepType: 'action', at: AT })!;
    const edgeId = addFlowEdge(doc, start!, stepId)!;
    expect(dependents(doc, stepId)).toEqual([edgeId]);
    expect(dependents(doc, flowId)).toEqual([start, stepId, edgeId]);
  });

  it('IA 하위 노드는 한 단계 위로 올라와 남으므로 딸리지 않는다', () => {
    const doc = new Y.Doc();
    const parent = addIaNode(doc, { parent: null, title: '상위' })!;
    addIaNode(doc, { parent, title: '하위' });
    expect(dependents(doc, parent)).toEqual([]);
  });

  it('화면에는 그 화면으로 가는 클릭 이동과 붙은 디스크립션이 딸린다', () => {
    const { doc, button, frameB } = setup();
    setScreenClickAction(doc, button, { action: 'navigate', target: frameB });
    const text = { title: '설명', body: '' };
    const description = addScreenDescription(doc, frameB, text)!;
    expect(dependents(doc, frameB)).toEqual([button, description]);
    setScreenClickAction(doc, button, { action: 'back' });
    expect(dependents(doc, frameB)).toEqual([description]);
  });

  it('이미 보이지 않던 항목은 세지 않는다', () => {
    const doc = new Y.Doc();
    const flowId = addFlow(doc);
    const [start] = dependents(doc, flowId);
    const stepId = addFlowStep(doc, { flowId, stepType: 'action', at: AT })!;
    addFlowEdge(doc, start!, stepId);
    deleteItem(doc, start!);
    expect(dependents(doc, stepId)).toEqual([]);
  });
});
