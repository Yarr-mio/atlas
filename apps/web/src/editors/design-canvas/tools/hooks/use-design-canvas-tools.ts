import type {
  ScreenNodeView,
  ScreenPoint,
  ScreenRect,
} from '@polaris/doc-model';
import { ScreenNodeType } from '@polaris/schema';
import { type RefObject, useCallback, useRef } from 'react';
import type * as Y from 'yjs';
import type { CanvasView } from '@/editors/canvas';
import { useAddFrame } from '@/editors/design-canvas/tools/hooks/use-add-frame';
import { useDesignTool } from '@/editors/design-canvas/tools/hooks/use-design-tool';
import { useDraw } from '@/editors/design-canvas/tools/hooks/use-draw';
import { useImageInsert } from '@/editors/design-canvas/tools/hooks/use-image-insert';
import { useImageSources } from '@/editors/design-canvas/tools/hooks/use-image-sources';
import {
  type TextResult,
  useTextDraft,
} from '@/editors/design-canvas/tools/hooks/use-text-draft';
import { useToolChoice } from '@/editors/design-canvas/tools/hooks/use-tool-choice';
import type { AssetTarget } from '@/shared/asset-upload';
import type { UndoOrigin } from '@/shared/undo';

export interface DesignCanvasToolsInput {
  doc: Y.Doc;
  undoOrigin: UndoOrigin;
  /** 레이어 순서 노드(selectScreenNodes) */
  nodes: readonly ScreenNodeView[];
  selectedId: string | null;
  select: (id: string | null) => void;
  /** 이미지를 올릴 프로젝트. 없으면 이미지 도구 · 끌어 놓기 · 붙여넣기가 꺼진다 */
  assets?: AssetTarget;
}

/** 새 노드(그림 · 텍스트 · 이미지)를 만드는 쪽 */
function useCreators(
  input: DesignCanvasToolsInput,
  viewRef: RefObject<CanvasView | null>,
  created: (id: string) => void,
) {
  const { doc, undoOrigin, nodes } = input;
  const { add, draw } = useDraw({ doc, undoOrigin, nodes, created });
  const addFrame = useAddFrame({ doc, undoOrigin, nodes, viewRef, created });
  const addText = useCallback(
    (at: ScreenPoint, { text, width, height }: TextResult) =>
      add(ScreenNodeType.enum.text, at, { ...at, width, height }, { text }),
    [add],
  );
  const addImage = useCallback(
    (at: ScreenPoint, rect: ScreenRect, asset: string) =>
      add(ScreenNodeType.enum.image, at, rect, { asset }),
    [add],
  );
  return { draw, addFrame, addText, addImage };
}

/**
 * 디자인 캔버스 도구 · 그리기 상태(W06-02): 도구 · 단축키 · 그리기 · 프레임 추가 · 텍스트 · 이미지.
 * 편집기 틀은 이 훅을 부르고 scopeRef · viewRef · pointerTool을 걸고 DesignToolPanels를 panels로 넘긴다
 */
export function useDesignCanvasTools(input: DesignCanvasToolsInput) {
  const { doc, undoOrigin, nodes, select } = input;
  const scopeRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<CanvasView>(null);
  const pickerRef = useRef<HTMLInputElement>(null);
  const tool = useDesignTool();
  const { reset } = tool;
  const created = useCallback(
    (id: string) => {
      select(id);
      reset();
    },
    [select, reset],
  );
  const creators = useCreators(input, viewRef, created);
  const text = useTextDraft({
    doc,
    undoOrigin,
    nodes,
    addText: creators.addText,
  });
  const image = useImageInsert({
    assets: input.assets,
    addImage: creators.addImage,
  });
  useImageSources({
    scope: scopeRef,
    viewRef,
    enabled: image.enabled,
    insert: image.insert,
  });
  const pickImage = image.enabled
    ? () => pickerRef.current?.click()
    : undefined;
  const choose = useToolChoice({
    scope: scopeRef,
    tool,
    nodes,
    selectedId: input.selectedId,
    pickImage,
    editText: text.edit,
  });
  return {
    scopeRef,
    viewRef,
    pickerRef,
    tool,
    choose,
    pickImage,
    creators,
    text,
    image,
    empty: nodes.length === 0,
  };
}

export type DesignCanvasTools = ReturnType<typeof useDesignCanvasTools>;

/** 화면에 넘기는 도구 상태(ref는 따로 넘긴다) */
export type DesignToolState = Omit<
  DesignCanvasTools,
  'scopeRef' | 'viewRef' | 'pickerRef'
>;
