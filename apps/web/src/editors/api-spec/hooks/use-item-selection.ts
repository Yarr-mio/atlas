import type { ApiSpecView } from '@polaris/doc-model';
import { ApiItemType } from '@polaris/schema';
import { useCallback, useEffect, useRef, useState } from 'react';
import { type ApiTab, tabOfItem } from '@/editors/api-spec/lib/api-tabs';

interface Selection {
  readonly tab: ApiTab;
  /** 탭마다 고른 항목. 다른 탭에 다녀와도 남는다 */
  readonly picked: Readonly<Partial<Record<ApiTab, string>>>;
}

function opened(
  spec: ApiSpecView,
  id: string | null,
  before: Selection,
): Selection {
  const tab = id === null ? null : tabOfItem(spec, id);
  return id === null || tab === null
    ? before
    : { tab, picked: { ...before.picked, [tab]: id } };
}

const START: Selection = { tab: ApiItemType.enum.endpoint, picked: {} };

/** 지금 탭과 탭마다 고른 항목. focusItemId(`[[API 명세#이름]]`)가 바뀌면 그 항목을 연다 */
export function useItemSelection(
  spec: ApiSpecView,
  focusItemId: string | null,
) {
  const latest = useRef(spec);
  useEffect(() => {
    latest.current = spec;
  });
  const [selection, setSelection] = useState(() =>
    opened(spec, focusItemId, START),
  );
  const [focused, setFocused] = useState(focusItemId);
  if (focused !== focusItemId) {
    setFocused(focusItemId);
    setSelection((before) => opened(spec, focusItemId, before));
  }
  /** 방금 만든 항목은 다음 렌더의 spec에 있으므로 탭을 함께 받는다 */
  const pick = useCallback(
    (tab: ApiTab, id: string) =>
      setSelection(({ picked }) => ({ tab, picked: { ...picked, [tab]: id } })),
    [],
  );
  const open = useCallback(
    (id: string) =>
      setSelection((before) => opened(latest.current, id, before)),
    [],
  );
  const setTab = useCallback(
    (tab: ApiTab) => setSelection((before) => ({ ...before, tab })),
    [],
  );
  return { ...selection, setTab, pick, open };
}
