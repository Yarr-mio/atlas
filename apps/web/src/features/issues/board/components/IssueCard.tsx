import { MoreHorizontal } from 'lucide-react';
import type { DragEvent } from 'react';
import type {
  IssueStatus,
  IssueSummary,
} from '@/features/issues/board/contract';
import { IssueBadges } from '@/features/issues/components/IssueBadges';
import { ISSUE_STATUSES } from '@/features/issues/board/contract';
import { issueNote, NO_ASSIGNEE } from '@/features/issues/lib/summary';
import { Avatar, cx, IconButton, Menu, MenuItem } from '@/ui';

/** 카드 DOM에 붙이는 이슈 id(놓을 자리를 셀 때 읽는다) */
export const CARD_ID_ATTRIBUTE = 'data-issue-id';
const MAX_AVATARS = 2;

/** G07: 카드 메뉴의 상태 바꾸기. 키보드로도 다른 열로 옮긴다(그 열 맨 아래) */
function CardMenu({
  issue,
  onMoveTo,
}: {
  issue: IssueSummary;
  onMoveTo: (status: IssueStatus) => void;
}) {
  const label = `${issue.key} 메뉴`;
  return (
    <Menu
      label={label}
      trigger={(trigger) => (
        <IconButton
          {...trigger}
          label={label}
          icon={<MoreHorizontal aria-hidden />}
          variant="ghost"
          size="sm"
        />
      )}
    >
      <p className="px-2 pt-1 pb-0.5 text-caption text-text-tertiary">
        상태 바꾸기
      </p>
      {ISSUE_STATUSES.map((status) => (
        <MenuItem
          key={status}
          selected={issue.status === status}
          onSelect={() => onMoveTo(status)}
        >
          {status}
        </MenuItem>
      ))}
    </Menu>
  );
}

function CardFooter({ issue, now }: { issue: IssueSummary; now: Date }) {
  const [first] = issue.assignees;
  return (
    <p className="truncate text-caption text-text-tertiary">
      {first || issue.blocked
        ? `${first?.name ?? NO_ASSIGNEE} · ${issueNote(issue, now)}`
        : NO_ASSIGNEE}
    </p>
  );
}

export interface IssueCardProps {
  issue: IssueSummary;
  now: Date;
  dragging: boolean;
  onDragStart: (event: DragEvent<HTMLElement>) => void;
  onDragEnd: () => void;
  onMoveTo: (status: IssueStatus) => void;
}

/** Issue/Card(E01): 키 · 제목 · 예외 배지 · 담당 아바타 · 담당 이름 · 최근 기록. 끌어서 옮긴다 */
export function IssueCard({
  issue,
  now,
  dragging,
  onDragStart,
  onDragEnd,
  onMoveTo,
}: IssueCardProps) {
  return (
    <li
      {...{ [CARD_ID_ATTRIBUTE]: issue.id }}
      aria-label={`${issue.key} ${issue.title}`}
      draggable
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
      className={cx(
        'group/card flex cursor-grab flex-col gap-1.5 rounded-card border border-border-subtle bg-surface px-3 py-2.5 shadow-card',
        dragging && 'opacity-40',
      )}
    >
      <div className="flex items-center gap-2">
        <span className="flex-1 text-caption text-text-tertiary">
          {issue.key}
        </span>
        <CardMenu issue={issue} onMoveTo={onMoveTo} />
      </div>
      <p className="text-body font-medium text-text">{issue.title}</p>
      <div className="flex flex-wrap items-center gap-1">
        <IssueBadges issue={issue} now={now} />
        {issue.assignees.slice(0, MAX_AVATARS).map(({ userId, name }) => (
          <Avatar key={userId} name={name} size={20} title={name} />
        ))}
      </div>
      <CardFooter issue={issue} now={now} />
    </li>
  );
}
