import type { PrdSectionKey } from '@polaris/schema';
import { PrdTableKey } from '@polaris/schema';
import type * as Y from 'yjs';
import { PrdTable } from '@/editors/prd/components/PrdTable';
import { tableOfSection } from '@/editors/prd/lib/prd-table-config';
import type { RequirementSelection } from '@/editors/prd/hooks/use-requirement-selection';
import type { UndoOrigin } from '@/shared/undo';

export interface PrdSectionTableProps {
  doc: Y.Doc;
  undoOrigin: UndoOrigin;
  sectionKey: PrdSectionKey;
  requirement: RequirementSelection;
}

/**
 * 절의 표(PRD-4): 4절 대상 사용자 · 6절 기능 요구사항 · 11절 리스크.
 * 11절은 표 아래 "체크리스트" 이름 뒤에 절 본문이 이어진다
 */
export function PrdSectionTable({
  doc,
  undoOrigin,
  sectionKey,
  requirement,
}: PrdSectionTableProps) {
  const table = tableOfSection(sectionKey);
  if (!table) {
    return null;
  }
  const isRequirement = table === PrdTableKey.enum.functional;
  return (
    <>
      <PrdTable
        doc={doc}
        undoOrigin={undoOrigin}
        table={table}
        selectedId={isRequirement ? requirement.selectedId : null}
        revealedId={isRequirement ? requirement.revealedId : null}
        onSelect={isRequirement ? requirement.select : undefined}
      />
      {table === PrdTableKey.enum.risks && (
        <h3 className="text-body-sm font-semibold">체크리스트</h3>
      )}
    </>
  );
}
