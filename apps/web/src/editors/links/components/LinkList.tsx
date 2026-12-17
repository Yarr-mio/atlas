import type { LinkView } from '@polaris/doc-model';
import { LinkRow } from '@/editors/links/components/LinkRow';
import type { LinkRowView } from '@/editors/links/lib/link-rows';

export interface LinkListProps {
  rows: readonly LinkRowView[];
  onUnlink: (link: LinkView) => void;
  onRetarget: (link: LinkView) => void;
}

/** 연결된 항목 목록(TR-1). 없으면 안내 한 줄 */
export function LinkList({ rows, onUnlink, onRetarget }: LinkListProps) {
  if (rows.length === 0) {
    return (
      <p className="px-4 py-6 text-center text-body-sm text-text-tertiary">
        연결된 항목이 없습니다
      </p>
    );
  }
  return (
    <ul aria-label="연결된 항목 목록">
      {rows.map((row) => (
        <LinkRow
          key={row.link.id}
          row={row}
          onUnlink={() => onUnlink(row.link)}
          onRetarget={() => onRetarget(row.link)}
        />
      ))}
    </ul>
  );
}
