import type * as Y from 'yjs';
import { selectRequirements } from '@/editors/prd/lib/prd-table-config';
import { useDocSelector } from '@/shared/collab';
import { RightPanel } from '@/shared/right-panel';

const NAME_SEPARATOR = ' · ';

export interface RequirementLinksPanelProps {
  doc: Y.Doc;
  rowId: string;
  onClose: () => void;
}

/** 고른 요구사항의 "연결된 항목" 패널 자리(PRD-11 · C01-2). 목록 · `＋ 연결 추가`는 W08 */
export function RequirementLinksPanel({
  doc,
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
      <p className="px-4 py-6 text-center text-body-sm text-text-tertiary">
        연결된 항목이 없습니다
      </p>
    </RightPanel>
  );
}
