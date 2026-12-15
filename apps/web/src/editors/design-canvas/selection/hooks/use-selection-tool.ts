import type { ScreenNodeView } from '@polaris/doc-model';
import { type RefObject, useCallback, useMemo, useState } from 'react';
import type * as Y from 'yjs';
import { useCommitPreview } from '@/editors/design-canvas/selection/hooks/use-commit-preview';
import { useSelectionKeys } from '@/editors/design-canvas/selection/hooks/use-selection-keys';
import {
  applyPreview,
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

/**
 * 고르기 · 옮기기 · 크기(W06-05) 상태: 끄는 중 미리보기(이 화면만), 놓을 때 한 번에 쓰기(⌘Z 한 번), 단축키.
 * shown은 미리보기를 덮은 노드라 캔버스 · 노드 그리기에 쓰고, 문서 계산은 nodes를 쓴다
 */
export function useSelectionTool(input: SelectionToolInput) {
  const { doc, undoOrigin, nodes, selectedIds, setSelected, active } = input;
  const [preview, setPreview] = useState<Preview>(NO_PREVIEW);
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
  const shown = useMemo(() => applyPreview(nodes, preview), [nodes, preview]);
  const shownById = useMemo(
    () => new Map(shown.map((node) => [node.id, node])),
    [shown],
  );
  const layer: SelectionLayerProps = {
    shown,
    nodes,
    selectedIds,
    setSelected,
    setPreview,
    commit,
  };
  return { shown, shownById, layer };
}
