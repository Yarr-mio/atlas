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
  /** 보낸 메모를 지운다. 메모 없이 답했거나 보내는 동안 더 쓴 글이면 남긴다 */
  readonly discardSent: (itemId: string, sent: string | undefined) => void;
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
  const discardSent = useCallback(
    (itemId: string, sent: string | undefined) =>
      setDrafts(
        (current) =>
          new Map(
            [...current].filter(
              ([id, { text }]) => id !== itemId || text.trim() !== sent,
            ),
          ),
      ),
    [],
  );
  return {
    draftOf: (itemId) => drafts.get(itemId),
    keep,
    discard,
    discardSent,
  };
}
