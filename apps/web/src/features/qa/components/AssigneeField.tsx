import type { Member } from '@polaris/schema';
import { Check, Plus } from 'lucide-react';
import { type ReactNode, useMemo, useState } from 'react';
import { moveMenuFocus } from '@/ui/menu-navigation';
import { Avatar, Button, Input, Popover, type PopoverTriggerProps } from '@/ui';

const OPTION_SELECTOR = '[role="option"]';
const SEARCH_LABEL = '팀원 찾기';
const ENTER = 'Enter';

export interface AssigneeFieldProps {
  members: readonly Member[];
  value: readonly string[];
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

function ChosenAssignees({ members, value, onChange }: AssigneeFieldProps) {
  return selectedMembers(members, value).map((member) => (
    <span
      key={member.userId}
      className="inline-flex items-center gap-1 rounded-full bg-surface-muted py-0.5 pr-1 pl-0.5 text-body-sm"
    >
      <Avatar aria-hidden name={member.name} size={20} />
      {member.name}
      <Button
        variant="ghost"
        size="sm"
        aria-label={`${member.name} 담당에서 빼기`}
        onClick={() => onChange(toggleId(value, member.userId))}
      >
        빼기
      </Button>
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
      {selected && <Check aria-hidden className="size-4 text-icon-accent" />}
    </button>
  );
}

function addTrigger(props: PopoverTriggerProps) {
  return (
    <Button variant="secondary" size="sm" {...props}>
      <Plus aria-hidden />
      담당자 추가
    </Button>
  );
}

export interface AssigneePopoverProps extends AssigneeFieldProps {
  /** 여는 버튼. 기본은 `＋ 담당자 추가` */
  trigger?: (props: PopoverTriggerProps) => ReactNode;
}

/** 팀원을 찾아 여러 명 고르는 목록 */
export function AssigneePopover({
  members,
  value,
  onChange,
  trigger = addTrigger,
}: AssigneePopoverProps) {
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
      trigger={trigger}
    >
      <div className="flex w-56 flex-col gap-1 p-1">
        <Input
          aria-label={SEARCH_LABEL}
          placeholder={SEARCH_LABEL}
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

/** L02 담당자: 여러 명 고르기. 자동 입력은 하지 않는다 */
export function AssigneeField({
  members,
  value,
  onChange,
}: AssigneeFieldProps) {
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-body-sm font-medium text-text">담당자</span>
      <div className="flex flex-wrap items-center gap-2">
        <ChosenAssignees members={members} value={value} onChange={onChange} />
        <AssigneePopover members={members} value={value} onChange={onChange} />
      </div>
    </div>
  );
}
