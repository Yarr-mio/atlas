import { X } from 'lucide-react';
import { type KeyboardEvent, useId, useState } from 'react';
import { EmailAddress } from '@polaris/schema';
import { cx } from '@/ui';

const SEPARATOR_KEYS: ReadonlySet<string> = new Set(['Enter', ',', ' ']);
const BACKSPACE = 'Backspace';
const INVALID_MESSAGE = '이메일 주소 형식이 아닙니다.';
const PENDING_MESSAGE =
  'Enter를 누르면 주소가 추가되고 초대를 보낼 수 있습니다.';

/** 칸 아래 한 줄: 형식 오류, 또는 아직 칩으로 넣지 않은 주소 안내 */
function fieldMessage(draft: string, invalid: boolean) {
  if (invalid) {
    return { text: INVALID_MESSAGE, className: 'text-text-danger' };
  }
  if (draft.trim()) {
    return { text: PENDING_MESSAGE, className: 'text-text-tertiary' };
  }
  return undefined;
}

function Chip({ email, onRemove }: { email: string; onRemove: () => void }) {
  return (
    <span className="inline-flex h-6 items-center gap-1 rounded-sm bg-surface-muted pr-1 pl-2 text-body-sm text-text">
      {email}
      <button
        type="button"
        aria-label={`${email} 빼기`}
        onClick={onRemove}
        className="flex text-icon-subtle hover:text-text"
      >
        <X aria-hidden className="size-3" />
      </button>
    </span>
  );
}

export interface EmailChipsInputProps {
  emails: string[];
  onChange: (emails: string[]) => void;
}

/** H04 이메일 칸: 입력한 주소를 칩으로 모은다. 붙여 넣은 여러 주소도 나눈다 */
export function EmailChipsInput({ emails, onChange }: EmailChipsInputProps) {
  const id = useId();
  const messageId = useId();
  const [draft, setDraft] = useState('');
  const [invalid, setInvalid] = useState(false);

  const commit = (raw: string) => {
    const parts = raw.split(/[\s,;]+/).filter((part) => part.length > 0);
    const valid = parts.filter((part) => EmailAddress.safeParse(part).success);
    setInvalid(valid.length < parts.length);
    if (valid.length > 0) {
      onChange([...new Set([...emails, ...valid.map((e) => e.toLowerCase())])]);
    }
    setDraft(valid.length < parts.length ? raw : '');
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (SEPARATOR_KEYS.has(event.key) && draft.trim()) {
      event.preventDefault();
      commit(draft);
    }
    if (event.key === BACKSPACE && !draft) {
      onChange(emails.slice(0, -1));
    }
  };

  const message = fieldMessage(draft, invalid);

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-body-sm font-medium text-text">
        이메일
      </label>
      <div className="flex min-h-9 flex-wrap items-center gap-1.5 rounded-control border border-border bg-surface px-2 py-1 focus-within:border-border-focus focus-within:shadow-focus">
        {emails.map((email) => (
          <Chip
            key={email}
            email={email}
            onRemove={() => onChange(emails.filter((e) => e !== email))}
          />
        ))}
        <input
          id={id}
          value={draft}
          aria-invalid={invalid || undefined}
          aria-describedby={message ? messageId : undefined}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={onKeyDown}
          onBlur={() => draft.trim() && commit(draft)}
          className="min-w-32 flex-1 bg-transparent text-body outline-none"
        />
      </div>
      {message && (
        <p id={messageId} className={cx('text-caption', message.className)}>
          {message.text}
        </p>
      )}
    </div>
  );
}
