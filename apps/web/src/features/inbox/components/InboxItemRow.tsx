import { type InboxItem, InboxKind } from '@polaris/schema';
import {
  ArrowRightLeft,
  ChevronRight,
  CircleCheck,
  CircleX,
  MessageSquare,
  UserCheck,
} from 'lucide-react';
import type { ReactNode } from 'react';
import {
  INBOX_KIND_DISPLAY,
  inboxExcerpt,
  inboxMeta,
  type InboxTone,
  inboxTitle,
} from '@/features/inbox/lib/inbox-display';
import { Badge, cx } from '@/ui';
import { FOCUS_RING } from '@/ui/focus';

const KIND_ICON: Readonly<Record<InboxKind, ReactNode>> = {
  [InboxKind.enum.version_approved]: <CircleCheck aria-hidden />,
  [InboxKind.enum.version_approval_revoked]: <CircleX aria-hidden />,
  [InboxKind.enum.mention]: <MessageSquare aria-hidden />,
  [InboxKind.enum.issue_assigned]: <UserCheck aria-hidden />,
  [InboxKind.enum.issue_handoff]: <ArrowRightLeft aria-hidden />,
  [InboxKind.enum.qa_case_assigned]: <UserCheck aria-hidden />,
  [InboxKind.enum.qa_bug_assigned]: <UserCheck aria-hidden />,
  [InboxKind.enum.qa_bug_needs_repro]: <MessageSquare aria-hidden />,
  [InboxKind.enum.qa_bug_reverify]: <CircleCheck aria-hidden />,
  [InboxKind.enum.qa_bug_reopened]: <CircleX aria-hidden />,
  [InboxKind.enum.qa_bug_needs_assign]: <UserCheck aria-hidden />,
};

/** 아이콘 바탕(C17): 승인은 주황 바탕, 멘션은 파랑 바탕 */
const ICON_TONE: Readonly<Record<InboxTone, string>> = {
  success: 'bg-status-warning-bg',
  neutral: 'bg-status-warning-bg',
  info: 'bg-status-info-bg',
};

export interface InboxItemRowProps {
  item: InboxItem;
  now: Date;
  onOpen: (item: InboxItem) => void;
}

/** C17 항목 하나: 종류 칩 · 누가 · 언제 · 무엇 · 이동 문구. 누르면 해결되고 대상으로 간다 */
export function InboxItemRow({ item, now, onOpen }: InboxItemRowProps) {
  const display = INBOX_KIND_DISPLAY[item.kind];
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
        <span
          className={cx(
            'flex shrink-0 self-start rounded-control p-1.5 text-icon [&_svg]:size-4',
            ICON_TONE[display.tone],
          )}
        >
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
          {excerpt && (
            <span className="line-clamp-2 text-caption text-text-secondary">
              {excerpt}
            </span>
          )}
          <span className="flex items-center gap-0.5 pt-0.5 text-caption font-medium text-text-accent [&_svg]:size-3.5">
            {display.link}
            <ChevronRight aria-hidden />
          </span>
        </span>
      </button>
    </li>
  );
}
