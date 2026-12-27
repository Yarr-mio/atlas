import {
  ChangeNoticeEvent,
  type InboxItem,
  InboxKind,
  InboxTargetType,
  QA_BUG_URGENT_LABEL,
} from '@polaris/schema';
import {
  ArrowRightLeft,
  CircleCheck,
  CircleX,
  FileText,
  History,
  MessageSquare,
  PauseCircle,
  TriangleAlert,
  UserCheck,
} from 'lucide-react';
import type { ReactNode } from 'react';
import {
  INBOX_KIND_DISPLAY,
  inboxMeta,
  inboxUrgent,
  type InboxTone,
} from '@/features/inbox/lib/inbox-display';
import { Badge, cx } from '@/ui';

const KIND_ICON: Readonly<Record<InboxKind, ReactNode>> = {
  [InboxKind.enum.version_approved]: <CircleCheck aria-hidden />,
  [InboxKind.enum.version_approval_revoked]: <CircleX aria-hidden />,
  [InboxKind.enum.mention]: <MessageSquare aria-hidden />,
  [InboxKind.enum.issue_assigned]: <UserCheck aria-hidden />,
  [InboxKind.enum.issue_handoff]: <ArrowRightLeft aria-hidden />,
  [InboxKind.enum.qa_case_assigned]: <UserCheck aria-hidden />,
  [InboxKind.enum.plan_change]: <FileText aria-hidden />,
  [InboxKind.enum.schedule_impact]: <TriangleAlert aria-hidden />,
  [InboxKind.enum.qa_bug_assigned]: <UserCheck aria-hidden />,
  [InboxKind.enum.qa_bug_needs_repro]: <MessageSquare aria-hidden />,
  [InboxKind.enum.qa_bug_reverify]: <CircleCheck aria-hidden />,
  [InboxKind.enum.qa_bug_reopened]: <CircleX aria-hidden />,
  [InboxKind.enum.qa_bug_needs_assign]: <UserCheck aria-hidden />,
  [InboxKind.enum.qa_bug_on_hold]: <PauseCircle aria-hidden />,
  [InboxKind.enum.qa_bug_repro_supplied]: <CircleCheck aria-hidden />,
  [InboxKind.enum.qa_case_completion]: <CircleCheck aria-hidden />,
  [InboxKind.enum.qa_case_returned]: <CircleX aria-hidden />,
  [InboxKind.enum.qa_bug_reassigned]: <ArrowRightLeft aria-hidden />,
  [InboxKind.enum.qa_bug_edited]: <FileText aria-hidden />,
};

/** 아이콘 바탕(C17): 승인 · 기획 변경 · 일정 영향은 주황 바탕, 멘션은 파랑 바탕 */
const ICON_TONE: Readonly<Record<InboxTone, string>> = {
  success: 'bg-status-warning-bg',
  neutral: 'bg-status-warning-bg',
  warning: 'bg-status-warning-bg text-status-warning-fg',
  info: 'bg-status-info-bg',
};

function iconOf({ kind, target }: InboxItem): ReactNode {
  const restored =
    kind === InboxKind.enum.plan_change &&
    target.type === InboxTargetType.PlanChange &&
    target.event === ChangeNoticeEvent.enum.restore;
  return restored ? <History aria-hidden /> : KIND_ICON[kind];
}

/** C17 항목 왼쪽 아이콘. 기획 변경 중 복원은 되돌림 아이콘 */
export function InboxItemIcon({ item }: { item: InboxItem }) {
  return (
    <span
      className={cx(
        'flex shrink-0 self-start rounded-control p-1.5 text-icon [&_svg]:size-4',
        ICON_TONE[INBOX_KIND_DISPLAY[item.kind].tone],
      )}
    >
      {iconOf(item)}
    </span>
  );
}

/** C17 항목 첫 줄: 종류 칩 · 누가 · 언제, 긴급 버그 리포트는 시간 옆에 긴급 */
export function InboxItemMeta({
  item,
  now,
  children,
}: {
  item: InboxItem;
  now: Date;
  children?: ReactNode;
}) {
  const display = INBOX_KIND_DISPLAY[item.kind];
  return (
    <span className="flex items-center gap-1.5">
      <Badge tone={display.tone}>{display.label}</Badge>
      <span className="truncate text-caption text-text-tertiary">
        {inboxMeta(item, now)}
        {inboxUrgent(item) && (
          <>
            {' · '}
            <span className="font-medium text-text-danger">
              {QA_BUG_URGENT_LABEL}
            </span>
          </>
        )}
      </span>
      {children}
    </span>
  );
}
