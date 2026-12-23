import {
  NO_OWNER_LABEL,
  OwnerName,
} from '@/editors/links/dev/components/OwnerName';
import {
  NO_DEV_DOCS_LABEL,
  StatusChips,
} from '@/editors/links/dev/components/StatusChips';
import { useDevLinks } from '@/editors/links/dev/hooks/dev-links-context';

/** 스토리보드 카드 아래 개발 줄(C06): 담당 · 상태별 개수. 둘 다 없으면 "담당 없음 · 개발 문서 없음" */
export function DevCardLine({ itemKey }: { itemKey: string }) {
  const item = useDevLinks()?.itemOf(itemKey);
  const empty = !item || (item.assignee === null && item.docs.length === 0);
  return (
    <div
      role="group"
      aria-label="개발"
      className="flex flex-wrap items-center gap-2 text-caption text-text-tertiary"
    >
      <span>개발</span>
      {empty ? (
        <span>
          {NO_OWNER_LABEL} · {NO_DEV_DOCS_LABEL}
        </span>
      ) : (
        <>
          <OwnerName assignee={item.assignee} />
          <StatusChips docs={item.docs} />
        </>
      )}
    </div>
  );
}
