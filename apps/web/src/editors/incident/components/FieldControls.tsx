import {
  QA_INCIDENT_FIELD_MAX,
  type QaIncidentFieldAttrs,
  QaIncidentFieldKind,
  qaTcDefaultOptions,
} from '@polaris/schema';
import { Check, ExternalLink } from 'lucide-react';
import { type FormEvent, type ReactNode, useState } from 'react';
import { useIncidentEditor } from '@/editors/incident/hooks/incident-editor-context';
import { fieldTone } from '@/editors/incident/lib/field-tone';
import { httpHref } from '@/shared/http-href';
import { Avatar, Badge, Button, Input } from '@/ui';

const ENTER = 'Enter';

export interface FieldControlProps {
  attrs: QaIncidentFieldAttrs;
  /** 값과 보일 이름 쓰기 */
  onWrite: (value: string, label?: string) => void;
  /** 입력을 마치고 편집기로 돌아감 */
  onDone: () => void;
}

function Option({
  selected,
  onPick,
  children,
}: {
  selected: boolean;
  onPick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      role="option"
      aria-selected={selected}
      onClick={onPick}
      className="flex h-8 w-full items-center gap-2 rounded-sm px-2 text-left text-body-sm outline-none hover:bg-surface-hover focus-visible:bg-surface-hover"
    >
      <span className="flex min-w-0 flex-1 items-center gap-2">{children}</span>
      {selected && <Check aria-hidden className="size-4 text-icon-accent" />}
    </button>
  );
}

/** 글 한 줄 입력과 적용 버튼, Enter로도 적용 */
function TextForm({
  label,
  placeholder,
  initial,
  onApply,
}: {
  label: string;
  placeholder: string;
  initial: string;
  onApply: (value: string) => void;
}) {
  const [draft, setDraft] = useState(initial);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    onApply(draft.trim());
  };
  return (
    <form className="flex items-center gap-1 p-1" onSubmit={submit}>
      <Input
        aria-label={label}
        placeholder={placeholder}
        value={draft}
        maxLength={QA_INCIDENT_FIELD_MAX}
        className="min-w-0 flex-1"
        onChange={(event) => setDraft(event.currentTarget.value)}
      />
      <Button type="submit" variant="secondary" size="sm">
        적용
      </Button>
    </form>
  );
}

/** Status와 Select, Select는 목록에 없는 글도 직접 입력 */
export function OptionControl({ attrs, onWrite, onDone }: FieldControlProps) {
  const { kind, value } = attrs;
  const options = qaTcDefaultOptions(kind);
  const pick = (next: string) => {
    onWrite(next);
    onDone();
  };
  return (
    <>
      <div role="listbox" aria-label="보기">
        {options.map((option) => (
          <Option
            key={option.id}
            selected={option.id === value}
            onPick={() => pick(option.id)}
          >
            <Badge
              tone={fieldTone({ kind, value: option.id })}
              dot={kind === QaIncidentFieldKind.enum.status}
            >
              {option.label}
            </Badge>
          </Option>
        ))}
      </div>
      {kind === QaIncidentFieldKind.enum.select && (
        <TextForm
          label="직접 입력"
          placeholder="직접 입력"
          initial={options.some(({ id }) => id === value) ? '' : value}
          onApply={pick}
        />
      )}
    </>
  );
}

export function PersonControl({ attrs, onWrite, onDone }: FieldControlProps) {
  const { members } = useIncidentEditor();
  const [query, setQuery] = useState('');
  const needle = query.trim().toLowerCase();
  const visible = members.filter(({ name }) =>
    name.toLowerCase().includes(needle),
  );
  return (
    <>
      <Input
        aria-label="팀원 찾기"
        placeholder="팀원 찾기"
        value={query}
        className="p-1"
        onChange={(event) => setQuery(event.currentTarget.value)}
      />
      <div role="listbox" aria-label="팀원" className="max-h-48 overflow-auto">
        {visible.map(({ userId, name }) => (
          <Option
            key={userId}
            selected={userId === attrs.value}
            onPick={() => {
              onWrite(userId, name);
              onDone();
            }}
          >
            <Avatar aria-hidden name={name} size={20} />
            <span className="truncate">{name}</span>
          </Option>
        ))}
        {visible.length === 0 && (
          <p className="px-2 py-1.5 text-body-sm text-text-tertiary">
            일치하는 팀원이 없습니다
          </p>
        )}
      </div>
    </>
  );
}

export function DateControl({ attrs, onWrite, onDone }: FieldControlProps) {
  return (
    <Input
      type="date"
      aria-label="날짜"
      className="p-1"
      value={attrs.value}
      onChange={(event) => onWrite(event.currentTarget.value)}
      onKeyDown={(event) => {
        // 날짜 입력은 Enter로 폼이 제출되지 않아 직접 받음
        if (event.key === ENTER) {
          event.preventDefault();
          onDone();
        }
      }}
    />
  );
}

export function UrlControl({ attrs, onWrite, onDone }: FieldControlProps) {
  const href = httpHref(attrs.value);
  return (
    <>
      <TextForm
        label="주소"
        placeholder="https://"
        initial={attrs.value}
        onApply={(value) => {
          onWrite(value);
          onDone();
        }}
      />
      {href && (
        <a
          href={href}
          target="_blank"
          rel="noreferrer"
          className="flex items-center gap-1 px-2 text-body-sm text-text-accent underline"
        >
          <ExternalLink aria-hidden className="size-4" />새 창에서 열기
        </a>
      )}
    </>
  );
}
