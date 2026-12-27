import type { ScreenNodeView } from '@polaris/doc-model';
import { type ReactNode, type RefObject, useCallback } from 'react';
import type * as Y from 'yjs';
import { Canvas, type CanvasView, SINGLE_CANVAS_PAGE } from '@/editors/canvas';
import {
  CanvasZoomBinding,
  type DesignCommands,
  ShortcutsButton,
} from '@/editors/design-canvas/commands';
import { ScreenNode } from '@/editors/design-canvas/components/ScreenNode';
import { PinLayer } from '@/editors/design-canvas/descriptions';
import type { useDesignSelection } from '@/editors/design-canvas/hooks/use-design-selection';
import { toCanvasNodes } from '@/editors/design-canvas/lib/canvas-nodes';
import {
  SelectionLayer,
  type SelectionLayerProps,
} from '@/editors/design-canvas/selection';
import {
  DesignToolPanels,
  type DesignToolState,
} from '@/editors/design-canvas/tools';
import type { UndoOrigin } from '@/shared/undo';

const renderNode = (id: string) => <ScreenNode id={id} />;

export interface EditorCanvasProps {
  doc: Y.Doc;
  undoOrigin: UndoOrigin;
  /** 끄는 중 미리보기를 덮은 노드 */
  shown: readonly ScreenNodeView[];
  /** 왼쪽 아래 개수 글자(문서 노드 기준. 복제 끌기 미리보기는 세지 않는다) */
  count: string;
  /** 선택 도구일 때 고르기 층 */
  selectionLayer: SelectionLayerProps | null;
  selection: ReturnType<typeof useDesignSelection>;
  tools: DesignToolState;
  viewRef: RefObject<CanvasView | null>;
  pickerRef: RefObject<HTMLInputElement | null>;
  commands: DesignCommands;
  /** 오른쪽 위 `UI 에셋`(CV-3) */
  uiAssets: ReactNode;
  /** 오른쪽 위 `▶ 미리보기`(PV-1) */
  preview: ReactNode;
  /** 번호 핀 도구로 누른 요소에 디스크립션을 붙이고, 붙였는지 돌려준다(DS-2) */
  onPin: (nodeId: string) => boolean;
  /** 처음 열 때 맞출 노드. 없으면 전체 */
  initialFitIds: readonly string[] | undefined;
}

interface TopBarExtraProps {
  preview: ReactNode;
  onShortcuts: () => void;
}

/** 오른쪽 위 막대 끝: `▶ 미리보기` · 단축키 표 버튼 */
function TopBarExtra({ preview, onShortcuts }: TopBarExtraProps) {
  return (
    <>
      {preview}
      <ShortcutsButton onClick={onShortcuts} />
    </>
  );
}

/** 공통 캔버스 + 도구 화면. 레이어 열 · 패널과 같은 선택을 쓴다 */
export function EditorCanvas({
  doc,
  undoOrigin,
  shown,
  count,
  selectionLayer,
  selection,
  tools,
  viewRef,
  pickerRef,
  commands,
  uiAssets,
  preview,
  onPin,
  initialFitIds,
}: EditorCanvasProps) {
  const selectNodes = useCallback(() => toCanvasNodes(shown), [shown]);
  return (
    <div className="relative min-w-0 flex-1">
      <Canvas
        doc={doc}
        renderNode={renderNode}
        selectNodes={selectNodes}
        layered
        origin={undoOrigin}
        count={count}
        selectedIds={selection.selectedIds}
        onSelectedIdsChange={selection.setSelected}
        keepSelectionVisible
        zoomPosition="top-left"
        fitBelowTopBar
        {...(initialFitIds ? { initialFitIds } : {})}
        viewRef={viewRef}
        pointerPage={SINGLE_CANVAS_PAGE}
        {...tools.tool.pointerProps}
        panels={
          <>
            <PinLayer shown={shown} selectedId={selection.onlyId} />
            <DesignToolPanels
              tools={tools}
              viewRef={viewRef}
              pickerRef={pickerRef}
              onPin={onPin}
              topBarAssets={uiAssets}
              topBarExtra={
                <TopBarExtra
                  preview={preview}
                  onShortcuts={() => commands.shortcuts.setOpen(true)}
                />
              }
            />
            {selectionLayer && <SelectionLayer {...selectionLayer} />}
            <CanvasZoomBinding zoomRef={commands.zoomRef} />
          </>
        }
      />
    </div>
  );
}
