import type { ScreenNodeView } from '@polaris/doc-model';
import { useMemo } from 'react';
import type * as Y from 'yjs';
import { ScreenPanel } from '@/editors/design-canvas/panel/components/ScreenPanel';
import { ScreenPanelContext } from '@/editors/design-canvas/panel/hooks/screen-panel-context';
import {
  LinkedSpecContext,
  type LinkedSpecValue,
} from '@/editors/design-canvas/panel/linked-spec';
import type { UndoOrigin } from '@/shared/undo';

export interface DesignPanelProps {
  doc: Y.Doc;
  undoOrigin: UndoOrigin;
  nodes: readonly ScreenNodeView[];
  /** 하나만 고른 노드. 없으면 패널을 닫는다 */
  node: ScreenNodeView | undefined;
  /** 편집기가 들고 있는 연결 명세 상태(선택이 바뀌어도 펼침이 남는다) */
  linkedSpec: LinkedSpecValue;
  onClose: () => void;
}

/** 디자인 캔버스 오른쪽 패널(CV-30 · 31): 하나만 골랐을 때 패널 문맥 · 연결 명세 문맥을 걸고 연다 */
export function DesignPanel({
  doc,
  undoOrigin,
  nodes,
  node,
  linkedSpec,
  onClose,
}: DesignPanelProps) {
  const panel = useMemo(
    () => ({ doc, undoOrigin, nodes }),
    [doc, undoOrigin, nodes],
  );
  return node ? (
    <ScreenPanelContext value={panel}>
      <LinkedSpecContext value={linkedSpec}>
        <ScreenPanel node={node} onClose={onClose} />
      </LinkedSpecContext>
    </ScreenPanelContext>
  ) : null;
}
