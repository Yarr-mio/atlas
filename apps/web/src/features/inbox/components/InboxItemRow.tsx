import { ChevronRight } from 'lucide-react';
import {
  InboxItemIcon,
  InboxItemMeta,
} from '@/features/inbox/components/InboxItemHead';
import {
  INBOX_KIND_DISPLAY,
  inboxExcerpt,
  inboxTitle,
} from '@/features/inbox/lib/inbox-display';
import type { InboxItem } from '@/features/inbox/lib/plan-change-contract';
import { cx } from '@/ui';
import { FOCUS_RING } from '@/ui/focus';

export interface InboxItemRowProps {
  item: InboxItem;
  now: Date;
  onOpen: (item: InboxItem) => void;
}

/** C17 항목 하나: 종류 칩 · 누가 · 언제 · 무엇 · 이동 문구. 누르면 해결되고 대상으로 간다 */
export function InboxItemRow({ item, now, onOpen }: InboxItemRowProps) {
  const excerpt = inboxExcerpt(item);
  return (
    <li>
      <button
        type="button"
        onClick={() => onOpen(item)}
        className={cx(
          'flex w-full gap-3 rounded-control p-3 text-left hover:bg-surface-hover',
          FOCUS_RING,
        )}
      >
        <InboxItemIcon item={item} />
        <span className="flex min-w-0 flex-1 flex-col gap-1">
          <InboxItemMeta item={item} now={now} />
          <span className="truncate text-body-sm font-medium text-text">
            {inboxTitle(item)}
          </span>
          {excerpt && (
            <span className="line-clamp-2 text-caption text-text-secondary">
              {excerpt}
            </span>
          )}
          <span className="flex items-center gap-0.5 pt-0.5 text-caption font-medium text-text-accent [&_svg]:size-3.5">
            {INBOX_KIND_DISPLAY[item.kind].link}
            <ChevronRight aria-hidden />
          </span>
        </span>
      </button>
    </li>
  );
}
