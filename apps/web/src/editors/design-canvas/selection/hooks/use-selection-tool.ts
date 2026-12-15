import type { ScreenNodeView } from '@polaris/doc-model';
import { type RefObject, useCallback, useMemo, useState } from 'react';
import type * as Y from 'yjs';
import { useCommitPreview } from '@/editors/design-canvas/selection/hooks/use-commit-preview';
import { useSelectionKeys } from '@/editors/design-canvas/selection/hooks/use-selection-keys';
import {
  applyCopyPreview,
  applyPreview,
  copyPreviewId,
  NO_PREVIEW,
  type Preview,
} from '@/editors/design-canvas/selection/lib/preview';
import type { Reparent } from '@/editors/design-canvas/selection/lib/reparent';
import type { SelectionLayerProps } from '@/editors/design-canvas/selection/components/SelectionLayer';
import type { CommitOptions } from '@/editors/design-canvas/selection/hooks/use-selection-gesture';
import type { UndoOrigin } from '@/shared/undo';

export interface SelectionToolInput {
  doc: Y.Doc;
  undoOrigin: UndoOrigin;
  /** 문서 노드(레이어 순서) */
  nodes: readonly ScreenNodeView[];
  selectedIds: ReadonlySet<string>;
  setSelected: (ids: ReadonlySet<string>) => void;
  /** 선택 도구를 고른 동안만 포인터 · 방향키를 받는다 */
  active: boolean;
  scope: RefObject<Element | null>;
  /** Option/Alt를 누른 채 옮기고 놓으면 옮기는 대신 부른다(CV-12, W06-07 복제하며 끌기) */
  duplicateMove?: (preview: Preview, reparents: readonly Reparent[]) => void;
}

interface DragPreview {
  readonly preview: Preview;
  readonly duplicate: boolean;
}

const NO_DRAG: DragPreview = { preview: NO_PREVIEW, duplicate: false };

/** 끄는 중 그릴 노드: 복제 끌기면 원본은 두고 복사본 미리보기를 더하고, 아니면 옮긴 칸을 덮는다 */
function shownOf(
  nodes: readonly ScreenNodeView[],
  { preview, duplicate }: DragPreview,
) {
  return duplicate
    ? applyCopyPreview(nodes, preview)
    : applyPreview(nodes, preview);
}

/**
 * 고르기 · 옮기기 · 크기(W06-05) 상태: 끄는 중 미리보기(이 화면만), 놓을 때 한 번에 쓰기(⌘Z 한 번), 단축키.
 * shown은 미리보기를 덮은 노드라 캔버스 · 노드 그리기에 쓰고, 문서 계산은 nodes를 쓴다.
 * 복제 끌기 중에는 원본이 제자리에 있고 복사본 미리보기가 움직이며 선택 테두리도 복사본에 그린다(결정 10)
 */
export function useSelectionTool(input: SelectionToolInput) {
  const { doc, undoOrigin, nodes, selectedIds, setSelected, active } = input;
  const [drag, setDrag] = useState<DragPreview>(NO_DRAG);
  const setPreview = useCallback(
    (preview: Preview, options?: CommitOptions) =>
      setDrag({ preview, duplicate: options?.duplicate ?? false }),
    [],
  );
  const write = useCommitPreview(doc, undoOrigin);
  const { duplicateMove } = input;
  const commit = useCallback(
    (
      preview: Preview,
      reparents: readonly Reparent[] = [],
      options?: CommitOptions,
    ) =>
      options?.duplicate && duplicateMove
        ? duplicateMove(preview, reparents)
        : write(preview, reparents),
    [write, duplicateMove],
  );
  useSelectionKeys(input.scope, {
    nodes,
    selectedIds,
    setSelected,
    commit,
    active,
  });
  const shown = useMemo(() => shownOf(nodes, drag), [nodes, drag]);
  const outlinedIds = useMemo(
    () =>
      drag.duplicate
        ? new Set([...selectedIds].map(copyPreviewId))
        : selectedIds,
    [drag.duplicate, selectedIds],
  );
  const shownById = useMemo(
    () => new Map(shown.map((node) => [node.id, node])),
    [shown],
  );
  const layer: SelectionLayerProps = {
    shown,
    outlinedIds,
    nodes,
    selectedIds,
    setSelected,
    setPreview,
    commit,
  };
  return { shown, shownById, layer };
}
