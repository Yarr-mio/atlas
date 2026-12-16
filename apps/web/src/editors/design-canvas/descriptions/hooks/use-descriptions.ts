import {
  addScreenDescription,
  isScreenNode,
  type ScreenDescriptionView,
  type ScreenNodeView,
  screenDescriptionsOf,
} from '@polaris/doc-model';
import { type RefObject, useCallback, useMemo, useState } from 'react';
import type * as Y from 'yjs';
import type { CanvasView } from '@/editors/canvas';
import type { DescriptionsValue } from '@/editors/design-canvas/descriptions/hooks/descriptions-context';
import { absoluteBoxes } from '@/editors/design-canvas/selection';
import type { UndoOrigin } from '@/shared/undo';

export interface DescriptionsInput {
  doc: Y.Doc;
  undoOrigin: UndoOrigin;
  /** 레이어 순서 노드. 문서가 바뀔 때마다 새 배열이라 디스크립션도 함께 다시 읽는다 */
  nodes: readonly ScreenNodeView[];
  select: (id: string | null) => void;
  viewRef: RefObject<CanvasView | null>;
}

const EMPTY_TEXT = { title: '', body: '' };

/**
 * 디스크립션 · 번호 핀 상태(DS-1 ~ DS-4): 문서의 디스크립션, 고른 핀, 패널에서 고치는 중인 것,
 * 캔버스에서 보기, 번호 핀 도구(N)로 요소에 붙이기
 */
export function useDescriptions({
  doc,
  undoOrigin,
  nodes,
  select,
  viewRef,
}: DescriptionsInput) {
  const descriptions = useMemo(
    () => screenDescriptionsOf(doc, nodes),
    [doc, nodes],
  );
  const [active, setActive] = useState<string | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const show = useCallback(
    (description: ScreenDescriptionView) => {
      select(description.target);
      setActive(description.id);
      const box = absoluteBoxes(nodes).get(description.target);
      if (box) {
        viewRef.current?.reveal(box);
      }
    },
    [nodes, select, viewRef],
  );
  /** 번호 핀 도구(DS-2): 요소에 빈 디스크립션을 붙이고 패널에서 바로 쓰게 한다. 최상위 프레임은 핀이 없어 건너뛴다 */
  const pin = useCallback(
    (nodeId: string) => {
      const node = nodes.find((each) => each.id === nodeId);
      if (!node || isScreenNode(node)) {
        return;
      }
      const id = addScreenDescription(doc, nodeId, EMPTY_TEXT, undoOrigin);
      if (id !== null) {
        select(nodeId);
        setActive(id);
        setEditing(id);
      }
    },
    [doc, nodes, select, undoOrigin],
  );
  const value = useMemo<DescriptionsValue>(
    () => ({ descriptions, active, editing, setEditing, show }),
    [descriptions, active, editing, show],
  );
  return { value, pin };
}
