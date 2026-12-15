import {
  type ScreenNodeView,
  selectScreenNodes,
  selectStoryboardFrames,
} from '@polaris/doc-model';
import { useMemo } from 'react';
import type * as Y from 'yjs';
import { Canvas } from '@/editors/canvas';
import { ScreenNode } from '@/editors/design-canvas/components/ScreenNode';
import { DesignCanvasContext } from '@/editors/design-canvas/hooks/design-canvas-context';
import {
  ImageUrlContext,
  useImageUrlResolver,
} from '@/editors/design-canvas/hooks/image-url-context';
import { useDesignSelection } from '@/editors/design-canvas/hooks/use-design-selection';
import { LayerPanel } from '@/editors/design-canvas/layers';
import { selectDesignCanvasNodes } from '@/editors/design-canvas/lib/canvas-nodes';
import {
  DesignToolPanels,
  TextEditingContext,
  useDesignCanvasTools,
} from '@/editors/design-canvas/tools';
import type { AssetTarget } from '@/shared/asset-upload';
import { useDocSelector } from '@/shared/collab';
import type { UndoOrigin } from '@/shared/undo';

export interface DesignCanvasEditorProps {
  doc: Y.Doc;
  undoOrigin: UndoOrigin;
  /** 이미지를 올리고 보여 줄 프로젝트(CV-4). 없으면 이미지를 넣지 않고 자리만 그린다 */
  assets?: AssetTarget;
}

const renderNode = (id: string) => <ScreenNode id={id} />;

function countText(nodes: readonly ScreenNodeView[]): string {
  return `화면 ${selectStoryboardFrames(nodes).length} · 레이어 ${nodes.length}`;
}

/**
 * 디자인 캔버스(CV · C05): 공통 캔버스 위에 레이어 트리를 그린다. 프레임 = 부모 노드(자식을 자른다),
 * 레이어 순서 = 겹침 순서. 왼쪽 레이어 열(CV-34)과 캔버스가 같은 선택을 쓴다.
 * 도구 · 그리기(tools/, W06-02) · 레이어 열(layers/, W06-03) · 오른쪽 패널(W06-04)은 이 폴더 아래 하위 폴더로 붙는다
 */
export function DesignCanvasEditor({
  doc,
  undoOrigin,
  assets,
}: DesignCanvasEditorProps) {
  const nodes = useDocSelector(doc, selectScreenNodes);
  const byId = useMemo(
    () => new Map(nodes.map((node) => [node.id, node])),
    [nodes],
  );
  const selection = useDesignSelection(byId);
  const { scopeRef, viewRef, pickerRef, ...tools } = useDesignCanvasTools({
    doc,
    undoOrigin,
    nodes,
    selectedId: selection.onlyId,
    select: selection.selectOne,
    ...(assets ? { assets } : {}),
  });
  const imageUrls = useImageUrlResolver(assets);
  return (
    <DesignCanvasContext value={byId}>
      <ImageUrlContext value={imageUrls}>
        <TextEditingContext value={tools.text.context}>
          <div ref={scopeRef} className="flex h-full">
            <LayerPanel
              doc={doc}
              undoOrigin={undoOrigin}
              nodes={nodes}
              selectedIds={selection.selectedIds}
              onSelectedIdsChange={selection.setSelected}
            />
            <div className="relative min-w-0 flex-1">
              <Canvas
                doc={doc}
                renderNode={renderNode}
                selectNodes={selectDesignCanvasNodes}
                layered
                origin={undoOrigin}
                count={countText(nodes)}
                selectedIds={selection.selectedIds}
                onSelectedIdsChange={selection.setSelected}
                viewRef={viewRef}
                {...tools.tool.pointerProps}
                panels={
                  <DesignToolPanels
                    tools={tools}
                    viewRef={viewRef}
                    pickerRef={pickerRef}
                  />
                }
              />
            </div>
          </div>
        </TextEditingContext>
      </ImageUrlContext>
    </DesignCanvasContext>
  );
}
