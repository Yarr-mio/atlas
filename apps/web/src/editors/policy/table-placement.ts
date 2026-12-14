import { selectCanvasNodes } from '@polaris/doc-model';
import type * as Y from 'yjs';
import {
  FIRST_TABLE_AT,
  NEW_TABLE_STEP_X,
} from '@/editors/policy/policy-config';

/** 새 표 자리(R-6): 가장 오른쪽 표의 오른쪽, 첫 표는 원점 */
export function nextTablePosition(doc: Y.Doc): { x: number; y: number } {
  const nodes = selectCanvasNodes(doc);
  if (nodes.length === 0) {
    return FIRST_TABLE_AT;
  }
  const rightmost = nodes.reduce((a, b) => (b.x > a.x ? b : a));
  return { x: rightmost.x + NEW_TABLE_STEP_X, y: rightmost.y };
}
