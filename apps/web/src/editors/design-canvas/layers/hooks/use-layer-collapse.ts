import type { ScreenNodeView } from '@polaris/doc-model';
import { useCallback, useState } from 'react';
import { layerAncestors } from '@/editors/design-canvas/layers/lib/layer-rows';

const NONE: ReadonlySet<string> = new Set();

function withoutAncestors(
  collapsed: ReadonlySet<string>,
  nodes: readonly ScreenNodeView[],
  selectedIds: ReadonlySet<string>,
): ReadonlySet<string> {
  const shown = new Set(
    [...selectedIds].flatMap((id) => layerAncestors(nodes, id)),
  );
  return [...shown].some((id) => collapsed.has(id))
    ? new Set([...collapsed].filter((id) => !shown.has(id)))
    : collapsed;
}

/**
 * 레이어 열의 접은 행(CV-34). 문서에 저장하지 않는 이 화면만의 상태다.
 * 캔버스에서 고른 노드가 접힌 부모 안에 있으면 그 부모들을 펼친다
 */
export function useLayerCollapse(
  nodes: readonly ScreenNodeView[],
  selectedIds: ReadonlySet<string>,
) {
  const [collapsed, setCollapsed] = useState<ReadonlySet<string>>(NONE);
  const [shownFor, setShownFor] = useState(selectedIds);
  if (shownFor !== selectedIds) {
    setShownFor(selectedIds);
    setCollapsed((current) => withoutAncestors(current, nodes, selectedIds));
  }
  const toggle = useCallback((id: string) => {
    setCollapsed((current) => {
      const next = new Set(current);
      if (!next.delete(id)) {
        next.add(id);
      }
      return next;
    });
  }, []);
  return { collapsed, toggle };
}
