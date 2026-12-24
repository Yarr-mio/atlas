import type { Member } from '@polaris/schema';
import { Check, Search, X } from 'lucide-react';
import { useState } from 'react';
import { useTeamMembers } from '@/editors/links/dev/hooks/use-team-members';
import type { DevLinkAssignee } from '@/editors/links/dev/lib/dev-link-assignee';
import { ROLE_LABEL } from '@/shared/role-label';
import { Avatar, cx, Input, LoadFailed, MenuSeparator } from '@/ui';

const SEARCH_LABEL = '팀원 찾기';
const FAILED = '팀원을 불러오지 못했습니다.';
const OPTION_CLASS =
  'flex w-full items-center gap-2 rounded-sm px-2 text-left text-body-sm outline-none hover:bg-surface-hover focus-visible:bg-surface-hover';

function MemberOption({
  member,
  selected,
  onPick,
}: {
  member: Member;
  selected: boolean;
  onPick: () => void;
}) {
  return (
    <button
      type="button"
      role="option"
      aria-selected={selected}
      tabIndex={-1}
      onClick={onPick}
      className={cx(OPTION_CLASS, 'h-12 aria-selected:bg-surface-hover')}
    >
      <Avatar aria-hidden name={member.name} />
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-text">{member.name}</span>
        <span className="text-caption text-text-tertiary">
          {ROLE_LABEL[member.role]}
        </span>
      </span>
      {selected && <Check aria-hidden className="size-4 text-icon-accent" />}
    </button>
  );
}

function ClearOption({ onClear }: { onClear: () => void }) {
  return (
    <button
      type="button"
      role="option"
      aria-selected={false}
      tabIndex={-1}
      onClick={onClear}
      className={cx(OPTION_CLASS, 'h-8 text-text-secondary')}
    >
      <X aria-hidden className="size-4" />
      담당 해제
    </button>
  );
}

export interface MemberListProps {
  ws: string;
  assigneeId: string | null;
  /** 늘 1명이어야 하는 담당이면 `담당 해제`를 뺀다 */
  required?: boolean;
  /** null이면 담당 해제 */
  onPick: (assignee: DevLinkAssignee | null) => void;
}

/** 담당 고르기 내용(C01-1): 팀원 찾기 · 팀원 목록(지금 담당에 체크) · `담당 해제` */
export function MemberList({
  ws,
  assigneeId,
  required = false,
  onPick,
}: MemberListProps) {
  const { data, isLoadingError, refetch } = useTeamMembers(ws);
  const [q, setQ] = useState('');
  const members = (data?.items ?? []).filter(({ name }) =>
    name.toLowerCase().includes(q.trim().toLowerCase()),
  );
  return (
    <div className="flex w-60 flex-col gap-1">
      <Input
        aria-label={SEARCH_LABEL}
        placeholder={SEARCH_LABEL}
        leadingIcon={<Search aria-hidden />}
        value={q}
        onChange={(event) => setQ(event.currentTarget.value)}
        autoFocus
      />
      {isLoadingError ? (
        <LoadFailed
          message={FAILED}
          onRetry={() => void refetch()}
          className="p-2"
        />
      ) : (
        data && (
          <p className="px-2 pt-1 text-caption text-text-tertiary">
            팀원 · {members.length}
          </p>
        )
      )}
      <div className="max-h-60 overflow-auto">
        {members.map((member) => (
          <MemberOption
            key={member.userId}
            member={member}
            selected={member.userId === assigneeId}
            onPick={() => onPick({ id: member.userId, name: member.name })}
          />
        ))}
      </div>
      {assigneeId !== null && !required && (
        <>
          <MenuSeparator />
          <ClearOption onClear={() => onPick(null)} />
        </>
      )}
    </div>
  );
}
