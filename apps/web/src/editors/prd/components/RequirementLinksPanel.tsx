import type * as Y from 'yjs';
import { ItemLinks } from '@/editors/links';
import { selectRequirements } from '@/editors/prd/lib/prd-table-config';
import { useDocSelector } from '@/shared/collab';
import { RightPanel } from '@/shared/right-panel';
import type { UndoOrigin } from '@/shared/undo';

const NAME_SEPARATOR = ' · ';

export interface RequirementLinksPanelProps {
  doc: Y.Doc;
  undoOrigin: UndoOrigin;
  rowId: string;
  onClose: () => void;
}

/** 고른 요구사항의 "연결된 항목" 패널(PRD-11 · C01-2): 공통 연결 부품(TR-1)을 FR 행에 붙인다 */
export function RequirementLinksPanel({
  doc,
  undoOrigin,
  rowId,
  onClose,
}: RequirementLinksPanelProps) {
  const rows = useDocSelector(doc, selectRequirements);
  const row = rows.find((candidate) => candidate.id === rowId);
  if (!row) {
    return null;
  }
  const name = [row.cells.code, row.cells.title]
    .filter((part) => part !== '')
    .join(NAME_SEPARATOR);
  return (
    <RightPanel title="연결된 항목" onClose={onClose}>
      <div className="flex flex-col gap-1 border-b border-border-subtle px-4 py-3">
        <p className="text-caption text-text-tertiary">PRD 요구사항</p>
        <p className="text-body font-semibold">{name}</p>
      </div>
      <ItemLinks doc={doc} source={rowId} undoOrigin={undoOrigin} />
    </RightPanel>
  );
}
