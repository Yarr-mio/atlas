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
import { LayerPanel } from '@/editors/design-canvas/layers';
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
const NO_SELECTION: ReadonlySet<string> = new Set();

function countText(nodes: readonly ScreenNodeView[]): string {
  return `화면 ${selectStoryboardFrames(nodes).length} · 레이어 ${nodes.length}`;
}

/**
 * 디자인 캔버스(CV · C05): 공통 캔버스 위에 레이어 트리를 그린다. 프레임 = 부모 노드(자식을 자른다),
 * 레이어 순서 = 겹침 순서. 왼쪽 레이어 열(CV-34) · 캔버스 · 오른쪽 패널이 같은 선택을 쓰고, 하나만 고르면
 * 오른쪽 패널(CV-30 · 31)이 열린다. 도구 모음(W06-02)은 이 폴더 아래 하위 폴더로 붙는다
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
  const [selected, setSelected] = useState(NO_SELECTION);
  const selectedIds = useMemo(
    () => new Set([...selected].filter((id) => byId.has(id))),
    [selected, byId],
  );
  const single = selectedIds.size === 1 ? [...selectedIds][0] : undefined;
  const panelNode = single === undefined ? undefined : byId.get(single);
  const panel = useMemo(
    () => ({ doc, undoOrigin, nodes }),
    [doc, undoOrigin, nodes],
  );
  return (
    <DesignCanvasContext value={byId}>
      <div className="flex h-full">
        <LayerPanel
          doc={doc}
          undoOrigin={undoOrigin}
          nodes={nodes}
          selectedIds={selectedIds}
          onSelectedIdsChange={setSelected}
        />
        <div className="min-w-0 flex-1">
          <Canvas
            doc={doc}
            renderNode={renderNode}
            selectNodes={selectDesignCanvasNodes}
            layered
            origin={undoOrigin}
            count={countText(nodes)}
            selectedIds={selectedIds}
            onSelectedIdsChange={setSelected}
            keepSelectionVisible
          />
        </div>
      </div>
      {panelNode && (
        <ScreenPanelContext value={panel}>
          <ScreenPanel
            node={panelNode}
            onClose={() => setSelected(NO_SELECTION)}
          />
        </ScreenPanelContext>
      )}
    </DesignCanvasContext>
  );
}
