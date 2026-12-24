import { ChevronRight } from 'lucide-react';
import { useId } from 'react';
import {
  InboxItemIcon,
  InboxItemMeta,
} from '@/features/inbox/components/InboxItemHead';
import { PlanChangeContractChips } from '@/features/inbox/components/PlanChangeContractChips';
import { PlanChangeResponse } from '@/features/inbox/components/PlanChangeResponse';
import type { NoteDrafts } from '@/features/inbox/hooks/use-note-drafts';
import { INBOX_KIND_DISPLAY } from '@/features/inbox/lib/inbox-display';
import {
  type PlanChangeItem,
  planChangeItems,
  planChangeNotes,
  planChangeTitle,
} from '@/features/inbox/lib/plan-change';
import { ApprovalBadge } from '@/features/versions';
import { cx } from '@/ui';
import { FOCUS_RING } from '@/ui/focus';

export interface PlanChangeRowProps {
  ws: string;
  item: PlanChangeItem;
  now: Date;
  drafts: NoteDrafts;
  onOpen: (item: PlanChangeItem) => void;
}

/**
 * C17 기획 변경 항목: 승인 배지 · 버전과 FR · 화면 · 이어진 API · 테이블 · 변경 노트(복원은 사유) · `변경 보기` · 응답 버튼.
 * 열어도 해결되지 않고 `확인함`을 눌러야 해결된다(알림 노트 2절)
 */
export function PlanChangeRow({
  ws,
  item,
  now,
  drafts,
  onOpen,
}: PlanChangeRowProps) {
  const { target } = item;
  const titleId = useId();
  const items = planChangeItems(target);
  return (
    <li
      aria-labelledby={titleId}
      className="flex gap-3 rounded-control bg-surface-muted p-3"
    >
      <InboxItemIcon item={item} />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <InboxItemMeta item={item} now={now}>
          <ApprovalBadge approved={target.approved} />
        </InboxItemMeta>
        <p id={titleId} className="text-body-sm font-medium text-text">
          {planChangeTitle(target)}
        </p>
        {items && <p className="text-caption text-text-secondary">{items}</p>}
        <PlanChangeContractChips target={target} />
        {planChangeNotes(target).map((note) => (
          <p
            key={note}
            className="line-clamp-4 text-caption whitespace-pre-wrap text-text-secondary"
          >
            {note}
          </p>
        ))}
        <button
          type="button"
          onClick={() => onOpen(item)}
          className={cx(
            'flex items-center gap-0.5 self-start rounded-sm text-caption font-medium text-text-accent hover:underline [&_svg]:size-3.5',
            FOCUS_RING,
          )}
        >
          {INBOX_KIND_DISPLAY[item.kind].link}
          <ChevronRight aria-hidden />
        </button>
        <PlanChangeResponse ws={ws} item={item} drafts={drafts} />
      </div>
    </li>
  );
}
