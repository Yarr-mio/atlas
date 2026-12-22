import { useEffect, useId, useLayoutEffect, useRef } from 'react';
import { useQaTcMentionContext } from '@/features/qa/hooks/qa-tc-mention-context';
import {
  qaTcMentionCandidates,
  type QaTcMentionMember,
} from '@/features/qa/lib/qa-tc-mention';
import { Avatar, cx } from '@/ui';

export const QA_TC_MENTION_LIST_LABEL = '멘션할 팀원';
const POPOVER_CLOSED = 'closed';

export interface QaTcMentionListProps {
  query: string;
  active: number;
  anchor: string;
  onPick: (member: QaTcMentionMember) => void;
  onDismiss: () => void;
}

export function mentionOptionId(listId: string, index: number): string {
  return `${listId}-option-${index}`;
}

function useMentionPopover(
  panel: { current: HTMLDivElement | null },
  count: number,
) {
  useLayoutEffect(() => {
    const element = panel.current;
    if (!element) {
      return;
    }
    if (count > 0 && !element.matches(':popover-open')) {
      element.showPopover();
    }
    if (count === 0 && element.matches(':popover-open')) {
      element.hidePopover();
    }
    return () => {
      if (element.matches(':popover-open')) {
        element.hidePopover();
      }
    };
  }, [count, panel]);
}

function MentionOption({
  member,
  id,
  selected,
  onPick,
}: {
  member: QaTcMentionMember;
  id: string;
  selected: boolean;
  onPick: (member: QaTcMentionMember) => void;
}) {
  return (
    <li
      id={id}
      role="option"
      aria-selected={selected}
      onMouseDown={(event) => {
        event.preventDefault();
        onPick(member);
      }}
      className={cx(
        'flex cursor-pointer items-center gap-2 rounded-control px-2 py-1.5',
        selected && 'bg-surface-hover',
      )}
    >
      <Avatar name={member.name} size={24} />
      <span className="flex min-w-0 flex-col">
        <span className="truncate text-body-sm text-text">{member.name}</span>
        <span className="truncate text-caption text-text-tertiary">
          {member.email}
        </span>
      </span>
    </li>
  );
}

/** 멘션 후보, 아바타 / 이름 / 메일, 표 영역에 잘리지 않는 최상위 레이어 */
export function QaTcMentionList({
  query,
  active,
  anchor,
  onPick,
  onDismiss,
}: QaTcMentionListProps) {
  const { members, requestMembers } = useQaTcMentionContext();
  const panel = useRef<HTMLDivElement>(null);
  const listId = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const candidates = qaTcMentionCandidates(members, query);
  useEffect(() => {
    requestMembers();
  }, [requestMembers]);
  useMentionPopover(panel, candidates.length);

  return (
    <div
      ref={panel}
      id={listId}
      popover="manual"
      data-qa-tc-mention-list=""
      onToggle={(event) => {
        if (event.newState === POPOVER_CLOSED && candidates.length > 0) {
          onDismiss();
        }
      }}
      style={{ positionAnchor: anchor }}
      className="inset-auto m-0 mt-1 flex w-56 flex-col rounded-control border border-border-subtle bg-surface p-1 shadow-popover [position-area:block-end_span-inline-end] [position-try-fallbacks:flip-block,flip-inline]"
    >
      <ul
        role="listbox"
        aria-label={QA_TC_MENTION_LIST_LABEL}
        className="flex flex-col"
      >
        {candidates.map((member, index) => (
          <MentionOption
            key={member.userId}
            member={member}
            id={mentionOptionId(listId, index)}
            selected={index === active}
            onPick={onPick}
          />
        ))}
      </ul>
    </div>
  );
}
