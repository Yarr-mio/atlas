import type { DevDocPerson, Member } from '@polaris/schema';
import { Plus, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useMembers } from '@/features/workspace-settings';
import { moveMenuFocus } from '@/ui/menu-navigation';
import { Avatar, Button, IconButton, Input, Popover } from '@/ui';

const OPTION_SELECTOR = '[role="option"]';
const SEARCH_LABEL = '팀원 찾기';
const ENTER = 'Enter';

export interface AssigneeEditorProps {
  ws: string;
  people: readonly DevDocPerson[];
  onAdd: (userId: string) => void;
  onRemove: (userId: string) => void;
}

function CandidateOption({
  member,
  onPick,
}: {
  member: Member;
  onPick: () => void;
}) {
  return (
    <button
      type="button"
      role="option"
      aria-selected={false}
      tabIndex={-1}
      onClick={onPick}
      className="flex h-8 w-full items-center gap-2 rounded-sm px-2 text-left text-body-sm outline-none hover:bg-surface-hover focus-visible:bg-surface-hover"
    >
      <Avatar aria-hidden name={member.name} size={20} />
      {member.name}
    </button>
  );
}

function CandidatePopover({
  ws,
  people,
  onAdd,
}: Pick<AssigneeEditorProps, 'ws' | 'people' | 'onAdd'>) {
  const { data: members } = useMembers(ws);
  const [query, setQuery] = useState('');
  const candidates = useMemo(() => {
    const assigned = new Set(people.map(({ userId }) => userId));
    const needle = query.trim();
    return (members?.items ?? []).filter(
      (member) =>
        !assigned.has(member.userId) &&
        (needle === '' || member.name.includes(needle)),
    );
  }, [members, people, query]);
  return (
    <Popover
      role="listbox"
      label="담당 후보"
      onOpen={(panel) => {
        setQuery('');
        panel.querySelector<HTMLInputElement>('input')?.focus();
      }}
      onKeyDown={(event) => moveMenuFocus(event, OPTION_SELECTOR)}
      trigger={(props) => (
        <Button variant="secondary" size="sm" {...props}>
          <Plus aria-hidden />
          담당 추가
        </Button>
      )}
    >
      {(close) => (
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
          {candidates.map((member) => (
            <CandidateOption
              key={member.userId}
              member={member}
              onPick={() => {
                onAdd(member.userId);
                close();
              }}
            />
          ))}
        </div>
      )}
    </Popover>
  );
}

/** 담당 여러 명 편집(D-7 · D-15). 후보는 팀원, 표시용이며 권한이 아니다 */
export function AssigneeEditor({
  ws,
  people,
  onAdd,
  onRemove,
}: AssigneeEditorProps) {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {people.map(({ userId, name }) => (
        <span
          key={userId}
          className="inline-flex items-center gap-1 rounded-full bg-surface-muted py-0.5 pr-0.5 pl-0.5 text-body-sm"
        >
          <Avatar aria-hidden name={name} size={20} />
          {name}
          <IconButton
            label={`${name} 담당에서 빼기`}
            icon={<X aria-hidden />}
            variant="ghost"
            size="sm"
            onClick={() => onRemove(userId)}
          />
        </span>
      ))}
      <CandidatePopover ws={ws} people={people} onAdd={onAdd} />
    </div>
  );
}
