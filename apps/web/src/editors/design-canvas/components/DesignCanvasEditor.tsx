import {
  type ScreenNodeView,
  selectScreenNodes,
  selectStoryboardFrames,
} from '@polaris/doc-model';
import { type ReactNode, type RefObject, useCallback, useMemo } from 'react';
import type * as Y from 'yjs';
import { Canvas, type CanvasView } from '@/editors/canvas';
import { UiAssetsButton } from '@/editors/design-canvas/assets';
import {
  CanvasZoomBinding,
  DesignCommandOverlays,
  type DesignCommands,
  ShortcutsButton,
  useDesignCommands,
} from '@/editors/design-canvas/commands';
import { ScreenNode } from '@/editors/design-canvas/components/ScreenNode';
import {
  DescriptionsContext,
  type DescriptionsValue,
  PinLayer,
  useDescriptions,
} from '@/editors/design-canvas/descriptions';
import { ExportNotice, exportMenuItems } from '@/editors/design-canvas/export';
import { DesignCanvasContext } from '@/editors/design-canvas/hooks/design-canvas-context';
import {
  ImageUrlContext,
  useImageUrlResolver,
} from '@/editors/design-canvas/hooks/image-url-context';
import { useDesignAddons } from '@/editors/design-canvas/hooks/use-design-addons';
import { useDesignSelection } from '@/editors/design-canvas/hooks/use-design-selection';
import {
  type FocusRequestProps,
  useFocusRequest,
} from '@/editors/design-canvas/hooks/use-focus-request';
import { LayerPanel } from '@/editors/design-canvas/layers';
import { toCanvasNodes } from '@/editors/design-canvas/lib/canvas-nodes';
import { ScreenPanel, ScreenPanelContext } from '@/editors/design-canvas/panel';
import {
  FlowPreview,
  PreviewButton,
  useFlowPreviewOpen,
} from '@/editors/design-canvas/preview';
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

/** focus: 열 때 할 일(스토리보드에서 넘어옴, SB-4 · 5 · 9). 처음 열 때 그 화면에 맞추고 한 번 고른다 */
export interface DesignCanvasEditorProps extends FocusRequestProps {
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
  /** 오른쪽 위 `UI 에셋`(CV-3) */
  uiAssets: ReactNode;
  /** 오른쪽 위 `▶ 미리보기`(PV-1) */
  preview: ReactNode;
  /** 번호 핀 도구로 누른 요소에 디스크립션을 붙인다(DS-2) */
  onPin: (nodeId: string) => void;
  /** 처음 열 때 맞출 노드. 없으면 전체 */
  initialFitIds: readonly string[] | undefined;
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
        {...(initialFitIds ? { initialFitIds } : {})}
        viewRef={viewRef}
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
                <>
                  {preview}
                  <ShortcutsButton
                    onClick={() => commands.shortcuts.setOpen(true)}
                  />
                </>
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
  assets: AssetTarget | undefined;
  text: TextEditingValue;
  descriptions: DescriptionsValue;
  children: ReactNode;
}

/** 노드 · 이미지 주소 · 텍스트 고치기 · 디스크립션 문맥 */
function EditorContexts({
  byId,
  assets,
  text,
  descriptions,
  children,
}: EditorContextsProps) {
  return (
    <DesignCanvasContext value={byId}>
      <ImageUrlContext value={useImageUrlResolver(assets)}>
        <TextEditingContext value={text}>
          <DescriptionsContext value={descriptions}>
            {children}
          </DescriptionsContext>
        </TextEditingContext>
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
  const descriptions = useDescriptions({
    doc,
    undoOrigin,
    nodes,
    select: selection.selectOne,
    viewRef,
  });
  return {
    nodes,
    byId,
    selection,
    tools,
    refs: { scopeRef, viewRef, pickerRef },
    commands,
    descriptions,
    ...selecting,
  };
}

/**
 * 디자인 캔버스(CV · C05): 공통 캔버스 위에 레이어 트리를 그린다. 프레임 = 부모 노드(자식을 자른다),
 * 레이어 순서 = 겹침 순서. 왼쪽 레이어 열(CV-34) · 캔버스 · 오른쪽 패널이 같은 선택을 쓰고, 하나만 고르면
 * 오른쪽 패널(CV-30 · 31)이 열린다. 요소 디스크립션은 번호 핀으로 보인다(DS-1). 도구 · 그리기(tools/) · 레이어 열(layers/) ·
 * 패널(panel/) · 디스크립션 · 핀(descriptions/) · 화면 흐름 미리보기(preview/) · UI 에셋(assets/) · PNG 내보내기(export/)는
 * 하위 폴더다
 */
export function DesignCanvasEditor(props: DesignCanvasEditorProps) {
  const { doc, undoOrigin, assets } = props;
  const editor = useDesignEditor(props);
  const { nodes, byId, selection, tools, commands, descriptions } = editor;
  const { scopeRef, viewRef, pickerRef } = editor.refs;
  const initialFit = useFocusRequest(props, editor);
  const preview = useFlowPreviewOpen(nodes);
  const addons = useDesignAddons(props, editor);
  return (
    <EditorContexts
      byId={editor.shownById}
      assets={assets}
      text={tools.text.context}
      descriptions={descriptions.value}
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
          shown={editor.shown}
          count={countText(nodes)}
          selectionLayer={tools.tool.selecting ? editor.layer : null}
          selection={selection}
          tools={tools}
          viewRef={viewRef}
          pickerRef={pickerRef}
          commands={commands}
          uiAssets={<UiAssetsButton insert={addons.insertAsset} />}
          preview={<PreviewButton {...preview.button} />}
          onPin={descriptions.pin}
          initialFitIds={initialFit}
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
      <FlowPreview {...preview.dialog} nodes={nodes} />
      <DesignCommandOverlays
        commands={commands}
        selectedCount={selection.selectedIds.size}
        menuNodeExtra={exportMenuItems(addons.pngExport)}
      />
      <ExportNotice exporter={addons.pngExport} />
    </EditorContexts>
  );
}
