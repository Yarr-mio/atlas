import type { MentionMember } from '@/features/comments/lib/mention-text';
import { Avatar, cx } from '@/ui';

export const MENTION_LIST_LABEL = '멘션할 팀원';

export interface MentionListProps {
  members: readonly MentionMember[];
  active: number;
  onPick: (member: MentionMember) => void;
}

/** `@` 멘션 후보(CM+2): 아바타 · 이름 · 메일. 누르거나 Enter로 고른다(입력 칸 포커스는 그대로) */
export function MentionList({ members, active, onPick }: MentionListProps) {
  return (
    <ul
      role="listbox"
      aria-label={MENTION_LIST_LABEL}
      className="absolute top-full left-2 z-comment-panel mt-1 flex w-56 flex-col rounded-control border border-border-subtle bg-surface p-1 shadow-popover"
    >
      {members.map((member, index) => (
        <li
          key={member.userId}
          role="option"
          aria-selected={index === active}
          onMouseDown={(event) => {
            event.preventDefault();
            onPick(member);
          }}
          className={cx(
            'flex cursor-pointer items-center gap-2 rounded-control px-2 py-1.5',
            index === active && 'bg-surface-hover',
          )}
        >
          <Avatar name={member.name} size={24} />
          <span className="flex min-w-0 flex-col">
            <span className="truncate text-body-sm text-text">
              {member.name}
            </span>
            <span className="truncate text-caption text-text-tertiary">
              {member.email}
            </span>
          </span>
        </li>
      ))}
    </ul>
  );
}
