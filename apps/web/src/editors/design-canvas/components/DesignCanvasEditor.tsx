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
 * 레이어 순서 = 겹침 순서. 왼쪽 레이어 열(CV-34)과 캔버스가 같은 선택을 쓴다.
 * 도구 모음(W06-02) · 레이어 열(W06-03) · 오른쪽 패널(W06-04)은 이 폴더 아래 하위 폴더로 붙는다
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
          />
        </div>
      </div>
    </DesignCanvasContext>
  );
}
