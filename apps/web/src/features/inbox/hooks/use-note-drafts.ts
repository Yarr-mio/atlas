import { useCallback, useState } from 'react';

/** 쓰던 일정 영향 메모. 칸을 접어도 글은 남는다 */
export interface NoteDraft {
  readonly text: string;
  readonly open: boolean;
}

export interface NoteDrafts {
  readonly draftOf: (itemId: string) => NoteDraft | undefined;
  readonly keep: (itemId: string, draft: NoteDraft) => void;
  readonly discard: (itemId: string) => void;
}

/** 항목마다 쓰던 메모. 탭을 옮기거나 칸을 접으면 폼이 사라지므로 목록보다 위에서 들고 있는다 */
export function useNoteDrafts(): NoteDrafts {
  const [drafts, setDrafts] = useState<ReadonlyMap<string, NoteDraft>>(
    () => new Map(),
  );
  const keep = useCallback(
    (itemId: string, draft: NoteDraft) =>
      setDrafts((current) => new Map(current).set(itemId, draft)),
    [],
  );
  const discard = useCallback(
    (itemId: string) =>
      setDrafts(
        (current) => new Map([...current].filter(([id]) => id !== itemId)),
      ),
    [],
  );
  return { draftOf: (itemId) => drafts.get(itemId), keep, discard };
}
