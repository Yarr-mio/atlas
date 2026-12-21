import { type InboxItem, InboxKind } from '@polaris/schema';
import { ChevronRight, CircleCheck, CircleX } from 'lucide-react';
import type { ReactNode } from 'react';
import {
  INBOX_KIND_DISPLAY,
  inboxMeta,
  inboxTitle,
} from '@/features/inbox/lib/inbox-display';
import { Badge, cx } from '@/ui';
import { FOCUS_RING } from '@/ui/focus';

const KIND_ICON: Readonly<Record<InboxKind, ReactNode>> = {
  [InboxKind.enum.version_approved]: <CircleCheck aria-hidden />,
  [InboxKind.enum.version_approval_revoked]: <CircleX aria-hidden />,
};

export interface InboxItemRowProps {
  item: InboxItem;
  now: Date;
  onOpen: (item: InboxItem) => void;
}

/** C17 항목 하나: 종류 칩 · 누가 · 언제 · 무엇 · 이동 문구. 누르면 해결되고 대상으로 간다 */
export function InboxItemRow({ item, now, onOpen }: InboxItemRowProps) {
  const display = INBOX_KIND_DISPLAY[item.kind];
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
        <span className="flex shrink-0 self-start rounded-control bg-status-warning-bg p-1.5 text-icon [&_svg]:size-4">
          {KIND_ICON[item.kind]}
        </span>
        <span className="flex min-w-0 flex-1 flex-col gap-1">
          <span className="flex items-center gap-1.5">
            <Badge tone={display.tone}>{display.label}</Badge>
            <span className="truncate text-caption text-text-tertiary">
              {inboxMeta(item, now)}
            </span>
          </span>
          <span className="truncate text-body-sm font-medium text-text">
            {inboxTitle(item)}
          </span>
          <span className="flex items-center gap-0.5 pt-0.5 text-caption font-medium text-text-accent [&_svg]:size-3.5">
            {display.link}
            <ChevronRight aria-hidden />
          </span>
        </span>
      </button>
    </li>
  );
}
