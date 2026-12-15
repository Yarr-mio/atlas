import { useCallback, useState } from 'react';

const NONE: ReadonlySet<string> = new Set();

/**
 * 고른 단계 · 연결선 · 텍스트 · 메모 id(FL-10). 오른쪽 패널 · 작은 막대(W05-03)가 이 값을 읽는다
 */
export function useFlowSelection() {
  const [selectedIds, setSelectedIds] = useState<ReadonlySet<string>>(NONE);
  const select = useCallback((id: string) => setSelectedIds(new Set([id])), []);
  const clear = useCallback(() => setSelectedIds(NONE), []);
  return { selectedIds, setSelectedIds, select, clear };
}
