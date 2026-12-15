import { useState } from 'react';
import type * as Y from 'yjs';
import { selectRequirements } from '@/editors/prd/lib/prd-table-config';
import { useDocSelector } from '@/shared/collab';

export interface RequirementSelection {
  /** 고른 FR 행. 그 행이 지워졌으면 null */
  selectedId: string | null;
  select: (rowId: string) => void;
  clear: () => void;
}

/** `연결`로 고른 요구사항 행(PRD-11). 패널은 이 행이 있을 때만 열린다 */
export function useRequirementSelection(doc: Y.Doc): RequirementSelection {
  const rows = useDocSelector(doc, selectRequirements);
  const [chosen, setChosen] = useState<string | null>(null);
  const live = chosen !== null && rows.some((row) => row.id === chosen);
  return {
    selectedId: live ? chosen : null,
    select: setChosen,
    clear: () => setChosen(null),
  };
}
