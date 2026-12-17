import { useState } from 'react';
import type * as Y from 'yjs';
import type { FollowRequest } from '@/editors/links';
import { selectRequirements } from '@/editors/prd/lib/prd-table-config';
import { useDocSelector } from '@/shared/collab';

export interface RequirementSelection {
  /** 고른 FR 행. 그 행이 지워졌으면 null */
  selectedId: string | null;
  /** 연결 따라가기로 고른 행(화면에 보이게 스크롤한다) */
  revealedId: string | null;
  select: (rowId: string) => void;
  clear: () => void;
}

/**
 * `연결`로 고른 요구사항 행(PRD-11). 패널은 이 행이 있을 때만 열린다.
 * 연결 따라가기 · FR 주소(`?anchor=`, TR-2 · C-6)로 온 FR도 같은 선택으로 고른다(요청마다 한 번)
 */
export function useRequirementSelection(
  doc: Y.Doc,
  follow?: FollowRequest,
): RequirementSelection {
  const rows = useDocSelector(doc, selectRequirements);
  const [chosen, setChosen] = useState<string | null>(null);
  const [revealedId, setRevealedId] = useState<string | null>(null);
  const [handled, setHandled] = useState<FollowRequest>();
  if (
    follow &&
    follow !== handled &&
    rows.some((row) => row.id === follow.itemId)
  ) {
    setHandled(follow);
    setChosen(follow.itemId);
    setRevealedId(follow.itemId);
  }
  const live = chosen !== null && rows.some((row) => row.id === chosen);
  return {
    selectedId: live ? chosen : null,
    revealedId,
    select: setChosen,
    clear: () => {
      setChosen(null);
      setRevealedId(null);
    },
  };
}
