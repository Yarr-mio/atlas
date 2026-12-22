import type { Member } from '@polaris/schema';
import { Check, Plus, Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import { QA_ROLE_LABEL } from '@/features/qa/lib/role-label';
import { moveMenuFocus } from '@/ui/menu-navigation';
import { Avatar, Badge, Button, Input, Popover } from '@/ui';

const OPTION_SELECTOR = '[role="option"]';
const SEARCH_LABEL = '팀원 찾기';
const ENTER = 'Enter';
const DEV_BADGE = '개발';

export interface QaAssigneeFieldProps {
  members: readonly Member[];
  value: readonly string[];
  autoIds: readonly string[];
  onChange: (ids: string[]) => void;
}

function selectedMembers(
  members: readonly Member[],
  value: readonly string[],
): Member[] {
  return value.flatMap((id) => {
    const found = members.find((member) => member.userId === id);
    return found ? [found] : [];
  });
}

function toggleId(value: readonly string[], userId: string): string[] {
  return value.includes(userId)
    ? value.filter((id) => id !== userId)
    : [...value, userId];
}

function ChosenAssignees({
  members,
  value,
  autoIds,
  onChange,
}: QaAssigneeFieldProps) {
  return selectedMembers(members, value).map((member) => (
    <span
      key={member.userId}
      aria-label={`담당 ${member.name}`}
      className="group relative inline-flex items-center gap-1 rounded-full bg-surface-muted py-0.5 pr-2 pl-0.5 text-body-sm"
    >
      <Avatar aria-hidden name={member.name} size={20} />
      {member.name}
      <span className="text-text-tertiary">{QA_ROLE_LABEL[member.role]}</span>
      {autoIds.includes(member.userId) && (
        <Badge tone="info">{DEV_BADGE}</Badge>
      )}
      <span className="pointer-events-none absolute inset-0 flex items-center justify-center rounded-full bg-surface-muted/80 opacity-0 group-hover:pointer-events-auto group-hover:opacity-100 group-focus-within:pointer-events-auto group-focus-within:opacity-100">
        <Button
          variant="ghost"
          size="sm"
          aria-label={`${member.name} 담당에서 빼기`}
          onClick={() => onChange(toggleId(value, member.userId))}
        >
          빼기
        </Button>
      </span>
    </span>
  ));
}

function AssigneeOption({
  member,
  selected,
  onToggle,
}: {
  member: Member;
  selected: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      role="option"
      aria-selected={selected}
      tabIndex={-1}
      onClick={onToggle}
      className="flex h-8 w-full items-center gap-2 rounded-sm px-2 text-left text-body-sm outline-none hover:bg-surface-hover focus-visible:bg-surface-hover"
    >
      <Avatar aria-hidden name={member.name} size={20} />
      <span className="flex-1">{member.name}</span>
      <span className="text-text-tertiary">{QA_ROLE_LABEL[member.role]}</span>
      {selected && <Check aria-hidden className="size-4 text-icon-accent" />}
    </button>
  );
}

function AssigneePopover({ members, value, onChange }: QaAssigneeFieldProps) {
  const [query, setQuery] = useState('');
  const visible = useMemo(() => {
    const needle = query.trim();
    if (needle === '') {
      return members;
    }
    return members.filter((member) => member.name.includes(needle));
  }, [members, query]);

  return (
    <Popover
      role="listbox"
      label="담당자"
      onOpen={(panel) => {
        setQuery('');
        panel.querySelector<HTMLInputElement>('input')?.focus();
      }}
      onKeyDown={(event) => moveMenuFocus(event, OPTION_SELECTOR)}
      trigger={(props) => (
        <Button variant="secondary" size="sm" {...props}>
          <Plus aria-hidden />
          담당자 추가
        </Button>
      )}
    >
      <div className="flex w-56 flex-col gap-1 p-1">
        <p className="px-2 text-caption text-text-tertiary">
          팀원 · {members.length}
        </p>
        <Input
          aria-label={SEARCH_LABEL}
          placeholder={SEARCH_LABEL}
          leadingIcon={<Search aria-hidden />}
          value={query}
          onChange={(event) => setQuery(event.currentTarget.value)}
          onKeyDown={(event) => {
            if (event.key === ENTER) {
              event.preventDefault();
            }
          }}
        />
        {visible.map((member) => (
          <AssigneeOption
            key={member.userId}
            member={member}
            selected={value.includes(member.userId)}
            onToggle={() => onChange(toggleId(value, member.userId))}
          />
        ))}
      </div>
    </Popover>
  );
}

/** L02 담당자이며 여러 명 고르기와 개발 배지 */
export function QaAssigneeField(props: QaAssigneeFieldProps) {
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-body-sm font-medium text-text">담당자</span>
      <div className="flex flex-wrap items-center gap-2">
        <ChosenAssignees {...props} />
        <AssigneePopover {...props} />
      </div>
    </div>
  );
}
