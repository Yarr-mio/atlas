import { useId } from 'react';
import { type DraftInput, useDraft } from '@/shared/draft';
import { cx } from '@/ui';

export interface TextCellProps extends DraftInput {
  label: string;
  placeholder?: string;
  /** 이름처럼 코드로 쓰는 글 */
  mono?: boolean;
  /** 새 줄의 이름 칸: 열리자마자 적는다 */
  autoFocus?: boolean;
  /** 미리 주는 값(datalist) */
  suggestions?: readonly string[];
  /** 거부는 아니지만 알릴 것(예: 이름이 겹침) */
  note?: string | undefined;
}

function Suggestions({
  id,
  values,
}: {
  id: string;
  values: readonly string[];
}) {
  return (
    <datalist id={id}>
      {values.map((value) => (
        <option key={value} value={value} />
      ))}
    </datalist>
  );
}

export interface CellMessageProps {
  id?: string;
  /** 거부된 까닭이면 바로 읽어 준다 */
  refused: boolean;
  children: string;
}

/** 칸 아래 안내: 거부된 까닭 또는 알릴 것 */
export function CellMessage({ id, refused, children }: CellMessageProps) {
  return (
    <p
      id={id}
      role={refused ? 'alert' : undefined}
      className={cx(
        'px-1 pb-1 text-caption',
        refused ? 'text-text-danger' : 'text-status-warning-fg',
      )}
    >
      {children}
    </p>
  );
}

/** 바로 고치는 표 칸. Enter · 다른 곳 누르기로 저장하고, 거부되면 쓰던 글을 문서에 넣지 않고 까닭을 보인다 */
export function TextCell({
  label,
  placeholder,
  mono = false,
  autoFocus,
  suggestions,
  note,
  ...draft
}: TextCellProps) {
  const { error, field } = useDraft(draft);
  const id = useId();
  const listId = `${id}-list`;
  const messageId = `${id}-message`;
  const message = error ?? note;
  return (
    <td>
      <input
        aria-label={label}
        aria-invalid={error ? true : undefined}
        aria-describedby={message ? messageId : undefined}
        title={field.value}
        placeholder={placeholder}
        autoFocus={autoFocus}
        autoComplete="off"
        spellCheck={false}
        list={suggestions ? listId : undefined}
        {...field}
        className={cx(
          'h-7 w-full min-w-0 truncate rounded-sm bg-transparent px-1 text-text ring-border-focus outline-none placeholder:text-text-placeholder hover:bg-surface-hover focus:bg-surface focus:ring-1 aria-invalid:ring-1 aria-invalid:ring-border-danger',
          mono && 'font-mono',
        )}
      />
      {suggestions && <Suggestions id={listId} values={suggestions} />}
      {message && (
        <CellMessage id={messageId} refused={error !== null}>
          {message}
        </CellMessage>
      )}
    </td>
  );
}
