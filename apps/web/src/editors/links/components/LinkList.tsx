import type { LinkView } from '@polaris/doc-model';
import type { LinkTarget } from '@polaris/schema';
import { IncomingLinkRow } from '@/editors/links/components/IncomingLinkRow';
import { LinkRow } from '@/editors/links/components/LinkRow';
import { targetKey } from '@/editors/links/lib/link-rows';
import type { LinkRowView } from '@/editors/links/lib/link-rows';

export interface LinkListProps {
  rows: readonly LinkRowView[];
  /** 다른 항목에서 들어온 연결의 출발 항목(나간 연결과 겹치지 않는 것) */
  incoming: readonly LinkTarget[];
  /** 이 목록 밖에 이은 것(개발 문서)이 있으면 비어도 "없습니다"라고 하지 않는다 */
  otherLinks?: boolean;
  /** 없으면(읽기 전용) × · `대상 바꾸기`를 두지 않는다 */
  onUnlink?: (link: LinkView) => void;
  onRetarget?: (link: LinkView) => void;
}

/** 연결된 항목 목록(TR-1): 나간 연결 뒤에 들어온 연결(TR-3). 없으면 안내 한 줄 */
export function LinkList({
  rows,
  incoming,
  otherLinks = false,
  onUnlink,
  onRetarget,
}: LinkListProps) {
  if (rows.length === 0 && incoming.length === 0) {
    return otherLinks ? null : (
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
          onUnlink={onUnlink && (() => onUnlink(row.link))}
          onRetarget={onRetarget && (() => onRetarget(row.link))}
        />
      ))}
      {incoming.map((source) => (
        <IncomingLinkRow
          key={targetKey(source.documentId, source.itemKey)}
          source={source}
        />
      ))}
    </ul>
  );
}
