import {
  moveScreenNode,
  type ScreenNodePlace,
  type ScreenNodeView,
  updateScreenNode,
} from '@polaris/doc-model';
import { useCallback, useMemo } from 'react';
import type * as Y from 'yjs';
import { LayerRow } from '@/editors/design-canvas/layers/components/LayerRow';
import { useLayerCollapse } from '@/editors/design-canvas/layers/hooks/use-layer-collapse';
import { useLayerDrag } from '@/editors/design-canvas/layers/hooks/use-layer-drag';
import { visibleLayerRows } from '@/editors/design-canvas/layers/lib/layer-rows';
import { nextLayerSelection } from '@/editors/design-canvas/layers/lib/layer-selection';
import { asUndoStep, type UndoOrigin } from '@/shared/undo';

export interface LayerPanelProps {
  doc: Y.Doc;
  undoOrigin: UndoOrigin;
  /** selectScreenNodes 순서(레이어 순서) */
  nodes: readonly ScreenNodeView[];
  selectedIds: ReadonlySet<string>;
  onSelectedIdsChange: (ids: ReadonlySet<string>) => void;
  /** 이름을 바로 고치는 행(CV-25 ⌘R · F2). 끝나면 onRenameEnd */
  renamingId?: string | null;
  onRenameEnd?: () => void;
}

/** 이름 고치기 끝: 바뀌었으면 쓰고(⌘Z 한 번) 고치기를 닫는다 */
function useRenameDone({
  doc,
  undoOrigin,
  nodes,
  renamingId,
  onRenameEnd,
}: LayerPanelProps) {
  return useCallback(
    (name: string | null) => {
      const node = nodes.find((each) => each.id === renamingId);
      if (node && name !== null && name !== node.name) {
        asUndoStep(undoOrigin, () =>
          updateScreenNode(doc, node.id, { name }, undoOrigin),
        );
      }
      onRenameEnd?.();
    },
    [doc, undoOrigin, nodes, renamingId, onRenameEnd],
  );
}

/** 레이어 트리 행 목록: 접기 · 행 누르기 · 끌어 옮기기(끌기 한 번 = 문서 쓰기 한 번 = ⌘Z 한 번) */
function LayerTree(props: LayerPanelProps) {
  const { doc, undoOrigin, nodes, selectedIds, onSelectedIdsChange } = props;
  const renamed = useRenameDone(props);
  const { collapsed, toggle } = useLayerCollapse(nodes, selectedIds);
  const rows = useMemo(
    () => visibleLayerRows(nodes, collapsed),
    [nodes, collapsed],
  );
  const move = useCallback(
    (id: string, place: ScreenNodePlace) =>
      moveScreenNode(doc, id, place, undoOrigin),
    [doc, undoOrigin],
  );
  const { dragging, drop, onRowPointerDown, listProps } = useLayerDrag(
    nodes,
    rows,
    move,
  );
  const select = useCallback(
    (id: string, additive: boolean) =>
      onSelectedIdsChange(nextLayerSelection(selectedIds, id, additive)),
    [selectedIds, onSelectedIdsChange],
  );
  const focusId =
    rows.find((row) => selectedIds.has(row.node.id))?.node.id ??
    rows[0]?.node.id;
  return (
    <div
      role="tree"
      aria-label="레이어"
      aria-multiselectable
      {...listProps}
      className="min-h-0 flex-1 overflow-y-auto pb-2"
    >
      {rows.map((row) => (
        <LayerRow
          key={row.node.id}
          row={row}
          selected={selectedIds.has(row.node.id)}
          focusable={row.node.id === focusId}
          drop={drop?.target.id === row.node.id ? drop.target.position : null}
          dragging={dragging === row.node.id}
          onSelect={select}
          onToggle={toggle}
          onPointerDown={onRowPointerDown}
          onRenamed={row.node.id === props.renamingId ? renamed : undefined}
        />
      ))}
    </div>
  );
}

/** 왼쪽 레이어 열(CV-34 · C05): 머리("레이어 N")와 레이어 트리. 캔버스와 같은 선택을 쓴다 */
export function LayerPanel(props: LayerPanelProps) {
  return (
    <aside
      aria-label="레이어 열"
      className="flex h-full w-60 shrink-0 flex-col border-r border-border bg-surface"
    >
      <h2 className="flex h-12 shrink-0 items-center gap-2 px-4 text-body font-semibold text-text">
        레이어
        <span className="text-caption font-normal text-text-tertiary">
          {props.nodes.length}
        </span>
      </h2>
      {props.nodes.length === 0 ? (
        <p className="px-4 text-body-sm text-text-tertiary">레이어 없음</p>
      ) : (
        <LayerTree {...props} />
      )}
    </aside>
  );
}
