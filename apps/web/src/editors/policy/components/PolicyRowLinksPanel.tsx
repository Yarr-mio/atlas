import { selectPolicyRowName } from '@polaris/doc-model';
import { useCallback } from 'react';
import type * as Y from 'yjs';
import { LinkSource, LinkSourceSummary } from '@/editors/links';
import { ItemLinks } from '@/editors/links/panel';
import { useDocSelector } from '@/shared/collab';
import { RightPanel } from '@/shared/right-panel';
import type { UndoOrigin } from '@/shared/undo';

const SOURCE_KIND = '정책';
const UNNAMED = '이름 없는 정책 행';

export interface PolicyRowLinksPanelProps {
  doc: Y.Doc;
  undoOrigin: UndoOrigin;
  rowId: string;
  onClose: () => void;
}

/**
 * 정책 행 `연결 편집` 패널(POL-12 · C03): 요구사항 · IA 항목 · 흐름 단계 · 화면 · 요소 · 설명 핀과 잇는다(9절).
 * 행이 지워지면 닫힌다
 */
export function PolicyRowLinksPanel({
  doc,
  undoOrigin,
  rowId,
  onClose,
}: PolicyRowLinksPanelProps) {
  const select = useCallback(
    (current: Y.Doc) => selectPolicyRowName(current, rowId),
    [rowId],
  );
  const row = useDocSelector(doc, select);
  if (!row) {
    return null;
  }
  const name = [row.code, row.name].filter((part) => part !== '').join(' · ');
  return (
    <LinkSource itemId={rowId}>
      <RightPanel title="관련 요구사항 · 정책" onClose={onClose}>
        <LinkSourceSummary kind={SOURCE_KIND} name={name || UNNAMED} />
        <ItemLinks doc={doc} source={rowId} undoOrigin={undoOrigin} />
      </RightPanel>
    </LinkSource>
  );
}
