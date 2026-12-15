import type { SelectionChange } from '@xyflow/react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

export type CanvasSelection = ReadonlySet<string>;

const NONE: CanvasSelection = new Set();

/** 하나만: 새로 고른 것이 앞 선택을 바꾼다 */
function nextSingle(
  current: CanvasSelection,
  changes: readonly SelectionChange[],
): CanvasSelection {
  const id = changes.reduce<string | null>(
    (selected, change) =>
      change.selected ? change.id : selected === change.id ? null : selected,
    current.values().next().value ?? null,
  );
  return id === null ? NONE : new Set([id]);
}

/** 여러 개: 고른 것은 더하고 푼 것은 뺀다(범위 선택 · Shift 더하기) */
function nextMany(
  current: CanvasSelection,
  changes: readonly SelectionChange[],
): CanvasSelection {
  const next = new Set(current);
  for (const change of changes) {
    if (change.selected) {
      next.add(change.id);
    } else {
      next.delete(change.id);
    }
  }
  return next;
}

const sameSelection = (a: CanvasSelection, b: CanvasSelection): boolean =>
  a.size === b.size && [...a].every((id) => b.has(id));

/** 편집기가 선택을 쥐면(예: 고른 관계선의 오른쪽 패널) 넘긴다 */
export interface ControlledSelection {
  readonly selectedId: string | null;
  readonly onSelect: (id: string | null) => void;
}

/** 여러 개를 고르는 편집기(사용자 흐름 FL-10) */
export interface ControlledMultiSelection {
  readonly selectedIds: CanvasSelection;
  readonly onSelectIds: (ids: CanvasSelection) => void;
}

export interface CanvasSelectionInput {
  readonly single?: ControlledSelection;
  readonly many?: ControlledMultiSelection;
}

function controlledIds({
  single,
  many,
}: CanvasSelectionInput): CanvasSelection | undefined {
  if (many) {
    return many.selectedIds;
  }
  if (single) {
    return single.selectedId === null ? NONE : new Set([single.selectedId]);
  }
  return undefined;
}

/** 노드 · 선을 고른다. 기본은 하나만, many를 넘기면 여러 개. 빈 곳을 누르면 해제된다 */
export function useCanvasSelection(input: CanvasSelectionInput = {}) {
  const { single, many } = input;
  const [own, setOwn] = useState<CanvasSelection>(NONE);
  const controlled = useMemo(
    () => controlledIds({ single, many }),
    [single, many],
  );
  const selectedIds = controlled ?? own;
  const setIds = useCallback(
    (ids: CanvasSelection) => {
      if (many) {
        many.onSelectIds(ids);
      } else if (single) {
        single.onSelect(ids.values().next().value ?? null);
      } else {
        setOwn(ids);
      }
    },
    [single, many],
  );
  const select = useCallback(
    (id: string | null) => setIds(id === null ? NONE : new Set([id])),
    [setIds],
  );
  // 노드 · 선 변경이 한 번 누름에 따로 오므로 아직 그리기 전인 마지막 선택을 기준으로 잇는다
  const latest = useRef(selectedIds);
  useEffect(() => {
    latest.current = selectedIds;
  }, [selectedIds]);
  const multiple = many !== undefined;
  const onSelectionChanges = useCallback(
    (changes: readonly SelectionChange[]) => {
      if (changes.length === 0) {
        return;
      }
      const next = (multiple ? nextMany : nextSingle)(latest.current, changes);
      if (!sameSelection(next, latest.current)) {
        latest.current = next;
        setIds(next);
      }
    },
    [multiple, setIds],
  );
  return { selectedIds, select, onSelectionChanges };
}
