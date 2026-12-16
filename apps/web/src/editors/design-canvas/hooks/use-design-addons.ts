import type { ScreenNodeView } from '@polaris/doc-model';
import type { RefObject } from 'react';
import type * as Y from 'yjs';
import type { CanvasView } from '@/editors/canvas';
import { useUiAssets } from '@/editors/design-canvas/assets';
import {
  exportMenuItems,
  exportNotice,
  usePngExport,
} from '@/editors/design-canvas/export';
import { useImageUrlResolver } from '@/editors/design-canvas/hooks/image-url-context';
import type { AssetTarget } from '@/shared/asset-upload';
import type { UndoOrigin } from '@/shared/undo';

export interface DesignAddonsInput {
  doc: Y.Doc;
  undoOrigin: UndoOrigin;
  assets?: AssetTarget;
}

/** 편집기 상태 가운데 이 훅이 쓰는 것(useDesignEditor 결과) */
export interface DesignAddonsEditor {
  nodes: readonly ScreenNodeView[];
  selection: {
    onlyId: string | null;
    setSelected: (ids: ReadonlySet<string>) => void;
  };
  refs: {
    scopeRef: RefObject<HTMLElement | null>;
    viewRef: RefObject<CanvasView | null>;
  };
}

/** 편집기에 얹는 UI 에셋 넣기(CV-3 · CV+4)와 그룹 · 프레임 PNG 내보내기(CV-33) */
export function useDesignAddons(
  { doc, undoOrigin, assets }: DesignAddonsInput,
  { nodes, selection, refs }: DesignAddonsEditor,
) {
  const pngExport = usePngExport({
    nodes,
    selectedId: selection.onlyId,
    resolveImage: useImageUrlResolver(assets),
  });
  const insertAsset = useUiAssets({
    doc,
    undoOrigin,
    nodes,
    viewRef: refs.viewRef,
    setSelected: selection.setSelected,
    scope: refs.scopeRef,
  });
  return {
    insertAsset,
    /** 편집 메뉴 덮개(DesignCommandOverlays)에 얹는 `PNG로 내보내기` 항목과 안내 */
    commandOverlays: {
      menuNodeExtra: exportMenuItems(pngExport),
      notice: exportNotice(pngExport),
    },
  };
}
