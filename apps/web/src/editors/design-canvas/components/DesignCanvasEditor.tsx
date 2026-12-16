import {
  type ScreenNodeView,
  selectScreenNodes,
  selectStoryboardFrames,
} from '@polaris/doc-model';
import { type ReactNode, type RefObject, useCallback, useMemo } from 'react';
import type * as Y from 'yjs';
import { Canvas, type CanvasView } from '@/editors/canvas';
import { UiAssetsButton, useUiAssets } from '@/editors/design-canvas/assets';
import {
  CanvasZoomBinding,
  DesignCommandOverlays,
  type DesignCommands,
  ShortcutsButton,
  useDesignCommands,
} from '@/editors/design-canvas/commands';
import { ScreenNode } from '@/editors/design-canvas/components/ScreenNode';
import {
  ExportMenuItem,
  ExportNotice,
  usePngExport,
} from '@/editors/design-canvas/export';
import { DesignCanvasContext } from '@/editors/design-canvas/hooks/design-canvas-context';
import {
  ImageUrlContext,
  type ImageUrlResolver,
  useImageUrlResolver,
} from '@/editors/design-canvas/hooks/image-url-context';
import { useDesignSelection } from '@/editors/design-canvas/hooks/use-design-selection';
import { LayerPanel } from '@/editors/design-canvas/layers';
import { toCanvasNodes } from '@/editors/design-canvas/lib/canvas-nodes';
import { ScreenPanel, ScreenPanelContext } from '@/editors/design-canvas/panel';
import {
  SelectionLayer,
  type SelectionLayerProps,
  useSelectionTool,
} from '@/editors/design-canvas/selection';
import {
  DesignToolPanels,
  type DesignToolState,
  TextEditingContext,
  type TextEditingValue,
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

interface EditorCanvasProps {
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
  /** 위 막대 `UI 에셋` 단추 */
  uiAssets: ReactNode;
}

/** 공통 캔버스 + 도구 화면. 레이어 열 · 패널과 같은 선택을 쓴다 */
function EditorCanvas({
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
        viewRef={viewRef}
        {...tools.tool.pointerProps}
        panels={
          <>
            <DesignToolPanels
              tools={tools}
              viewRef={viewRef}
              pickerRef={pickerRef}
              topBarAssets={uiAssets}
              topBarExtra={
                <ShortcutsButton
                  onClick={() => commands.shortcuts.setOpen(true)}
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

interface EditorContextsProps {
  byId: ReadonlyMap<string, ScreenNodeView>;
  imageUrls: ImageUrlResolver | null;
  text: TextEditingValue;
  children: ReactNode;
}

/** 노드 · 이미지 주소 · 텍스트 고치기 문맥 */
function EditorContexts({
  byId,
  imageUrls,
  text,
  children,
}: EditorContextsProps) {
  return (
    <DesignCanvasContext value={byId}>
      <ImageUrlContext value={imageUrls}>
        <TextEditingContext value={text}>{children}</TextEditingContext>
      </ImageUrlContext>
    </DesignCanvasContext>
  );
}

interface EditorPanelProps {
  doc: Y.Doc;
  undoOrigin: UndoOrigin;
  nodes: readonly ScreenNodeView[];
  /** 하나만 고른 노드. 없으면 패널을 닫는다 */
  node: ScreenNodeView | undefined;
  onClose: () => void;
}

/** 오른쪽 패널(CV-30 · 31): 하나만 골랐을 때 */
function EditorPanel({
  doc,
  undoOrigin,
  nodes,
  node,
  onClose,
}: EditorPanelProps) {
  const panel = useMemo(
    () => ({ doc, undoOrigin, nodes }),
    [doc, undoOrigin, nodes],
  );
  return node ? (
    <ScreenPanelContext value={panel}>
      <ScreenPanel node={node} onClose={onClose} />
    </ScreenPanelContext>
  ) : null;
}

/** 편집기 상태: 문서 노드 · 함께 쓰는 선택 · 도구 · 편집 명령 · 고르기(끄는 중 미리보기) */
function useDesignEditor({ doc, undoOrigin, assets }: DesignCanvasEditorProps) {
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
  const commands = useDesignCommands({
    doc,
    undoOrigin,
    nodes,
    ...selection,
    scope: scopeRef,
    viewRef,
    assets,
  });
  const selecting = useSelectionTool({
    doc,
    undoOrigin,
    nodes,
    ...selection,
    active: tools.tool.selecting && tools.text.draft === null,
    scope: scopeRef,
    duplicateMove: commands.duplicateMove,
  });
  const imageUrls = useImageUrlResolver(assets);
  const pngExport = usePngExport({
    nodes,
    selectedId: selection.onlyId,
    resolveImage: imageUrls,
  });
  const insertAsset = useUiAssets({
    doc,
    undoOrigin,
    nodes,
    viewRef,
    setSelected: selection.setSelected,
    scope: scopeRef,
  });
  return {
    nodes,
    byId,
    selection,
    tools,
    refs: { scopeRef, viewRef, pickerRef },
    commands,
    imageUrls,
    pngExport,
    insertAsset,
    ...selecting,
  };
}

/**
 * 디자인 캔버스(CV · C05): 공통 캔버스 위에 레이어 트리를 그린다. 프레임 = 부모 노드(자식을 자른다),
 * 레이어 순서 = 겹침 순서. 왼쪽 레이어 열(CV-34) · 캔버스 · 오른쪽 패널이 같은 선택을 쓰고, 하나만 고르면
 * 오른쪽 패널(CV-30 · 31)이 열린다. 도구 · 그리기(tools/) · 레이어 열(layers/) · 패널(panel/) · UI 에셋(assets/) ·
 * PNG 내보내기(export/)는 하위 폴더다
 */
export function DesignCanvasEditor(props: DesignCanvasEditorProps) {
  const { doc, undoOrigin } = props;
  const { nodes, byId, selection, tools, refs, commands, ...more } =
    useDesignEditor(props);
  const { scopeRef, viewRef, pickerRef } = refs;
  const { imageUrls, pngExport, insertAsset, shown, shownById, layer } = more;
  return (
    <EditorContexts
      byId={shownById}
      imageUrls={imageUrls}
      text={tools.text.context}
    >
      <div ref={scopeRef} className="flex h-full">
        <LayerPanel
          doc={doc}
          undoOrigin={undoOrigin}
          nodes={nodes}
          selectedIds={selection.selectedIds}
          onSelectedIdsChange={selection.setSelected}
          renamingId={commands.rename.id}
          onRenameEnd={commands.rename.end}
        />
        <EditorCanvas
          doc={doc}
          undoOrigin={undoOrigin}
          shown={shown}
          count={countText(nodes)}
          selectionLayer={tools.tool.selecting ? layer : null}
          selection={selection}
          tools={tools}
          viewRef={viewRef}
          pickerRef={pickerRef}
          commands={commands}
          uiAssets={<UiAssetsButton insert={insertAsset} />}
        />
      </div>
      <EditorPanel
        doc={doc}
        undoOrigin={undoOrigin}
        nodes={nodes}
        node={
          selection.onlyId === null ? undefined : byId.get(selection.onlyId)
        }
        onClose={() => selection.selectOne(null)}
      />
      <DesignCommandOverlays
        commands={commands}
        selectedCount={selection.selectedIds.size}
        menuNodeExtra={(close) => (
          <ExportMenuItem exporter={pngExport} onClose={close} />
        )}
      />
      <ExportNotice exporter={pngExport} />
    </EditorContexts>
  );
}
