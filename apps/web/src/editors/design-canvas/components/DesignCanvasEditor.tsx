import {
  type ScreenNodeView,
  selectScreenNodes,
  selectStoryboardFrames,
} from '@polaris/doc-model';
import { useMemo, useState } from 'react';
import type * as Y from 'yjs';
import { Canvas } from '@/editors/canvas';
import { ScreenNode } from '@/editors/design-canvas/components/ScreenNode';
import { DesignCanvasContext } from '@/editors/design-canvas/hooks/design-canvas-context';
import { selectDesignCanvasNodes } from '@/editors/design-canvas/lib/canvas-nodes';
import { ScreenPanel } from '@/editors/design-canvas/panel/components/ScreenPanel';
import { ScreenPanelContext } from '@/editors/design-canvas/panel/hooks/screen-panel-context';
import { useDocSelector } from '@/shared/collab';
import type { UndoOrigin } from '@/shared/undo';

export interface DesignCanvasEditorProps {
  doc: Y.Doc;
  undoOrigin: UndoOrigin;
}

const renderNode = (id: string) => <ScreenNode id={id} />;

function countText(nodes: readonly ScreenNodeView[]): string {
  return `화면 ${selectStoryboardFrames(nodes).length} · 레이어 ${nodes.length}`;
}

/**
 * 디자인 캔버스(CV · C05): 공통 캔버스 위에 레이어 트리를 그린다. 프레임 = 부모 노드(자식을 자른다),
 * 레이어 순서 = 겹침 순서. 지금 조작은 하나 고르기 · 끌어 옮기기 · 확대뿐이다.
 * 하나를 고르면 오른쪽 패널(panel/)이 열린다. 도구 모음(W06-02) · 레이어 열(W06-03)은 이 폴더 아래 하위 폴더로 붙는다
 */
export function DesignCanvasEditor({
  doc,
  undoOrigin,
}: DesignCanvasEditorProps) {
  const nodes = useDocSelector(doc, selectScreenNodes);
  const byId = useMemo(
    () => new Map(nodes.map((node) => [node.id, node])),
    [nodes],
  );
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selected = selectedId === null ? undefined : byId.get(selectedId);
  const panel = useMemo(
    () => ({ doc, undoOrigin, nodes }),
    [doc, undoOrigin, nodes],
  );
  return (
    <DesignCanvasContext value={byId}>
      <div className="h-full">
        <Canvas
          doc={doc}
          renderNode={renderNode}
          selectNodes={selectDesignCanvasNodes}
          layered
          origin={undoOrigin}
          count={countText(nodes)}
          selectedId={selected ? selected.id : null}
          onSelectionChange={setSelectedId}
          keepSelectionVisible
        />
      </div>
      {selected && (
        <ScreenPanelContext value={panel}>
          <ScreenPanel node={selected} onClose={() => setSelectedId(null)} />
        </ScreenPanelContext>
      )}
    </DesignCanvasContext>
  );
}
