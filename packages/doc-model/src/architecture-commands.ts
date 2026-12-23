import {
  ArchitectureArrowCells,
  ArchitectureItemType,
  ArchitectureNodeCells,
} from '@polaris/schema';
import type * as Y from 'yjs';
import { type CanvasRect, setCanvasRect } from './canvas.ts';
import { type FixedDocEdit, fixedItemCommands } from './fixed-doc-commands.ts';

/** 노드 이름은 겹칠 수 있다(같은 이름의 외부 서비스가 둘일 수 있다). 겹치면 fixedDocDuplicates가 알려 준다 */
const nodes = fixedItemCommands({
  type: ArchitectureItemType.enum.node,
  cells: ArchitectureNodeCells,
  refusesSecrets: true,
});
const arrows = fixedItemCommands({
  type: ArchitectureItemType.enum.arrow,
  cells: ArchitectureArrowCells,
  refusesSecrets: true,
});

type NodeInput = Parameters<(typeof nodes)['add']>[1];

/** 노드를 캔버스 자리에 만든다. 옮기기는 setCanvasRect */
export function addArchitectureNode(
  doc: Y.Doc,
  input: NodeInput,
  rect: CanvasRect,
  origin?: unknown,
): FixedDocEdit {
  return nodes.add(
    doc,
    input,
    { also: (id) => setCanvasRect(doc, id, rect) },
    origin,
  );
}
export const updateArchitectureNode = nodes.update;
export const addArchitectureArrow = arrows.add;
export const updateArchitectureArrow = arrows.update;
