import type { FixedDocEdit } from '@polaris/doc-model';
import { FIXED_DOC_NAME_MAX } from '@polaris/schema';
import { useId } from 'react';
import { OpenExisting } from '@/editors/api-spec/components/OpenExisting';
import { useApiSpec } from '@/editors/api-spec/hooks/api-spec-context';
import { useNameDraft } from '@/editors/api-spec/hooks/use-name-draft';
import { editError } from '@/editors/api-spec/lib/api-labels';
import { cx } from '@/ui';

/** 자리마다 다른 모양: 표 칸 · 상세의 제목 · 배지 안 */
const BOX_CLASS = {
  cell: '-mx-1 min-w-8 px-1 font-mono',
  title: '-mx-1 max-w-full min-w-8 px-1 text-h3 font-semibold',
  badge: '',
} as const;

export interface NameCellProps {
  label: string;
  value: string;
  /** 받는 모양 안내. 어긋나면 칸 아래에 보인다 */
  rule: string;
  onCommit: (text: string) => FixedDocEdit;
  /** 방금 만든 줄: 바로 고쳐 적게 이름을 모두 고른 채로 연다 */
  autoFocus?: boolean;
  numeric?: boolean;
  box?: keyof typeof BOX_CLASS;
  className?: string;
}

/**
 * 이름 칸(경로 · 스키마 이름 · 코드 · 필드 · 상태 번호): 다 적은 뒤 검사하고 문서에 쓴다.
 * 어긋나거나 겹치면 쓰지 않고 까닭을 보인다. 겹치면 기존 항목으로 옮겨 갈 수 있다(AC-CM-03)
 */
export function NameCell({
  label,
  value,
  rule,
  onCommit,
  autoFocus,
  numeric,
  box = 'cell',
  className,
}: NameCellProps) {
  const errorId = useId();
  const { open } = useApiSpec();
  const draft = useNameDraft(value, onCommit);
  const { rejected, reset } = draft;
  return (
    <span className="flex min-w-0 flex-col gap-1">
      <input
        aria-label={label}
        aria-invalid={rejected ? true : undefined}
        aria-describedby={rejected ? errorId : undefined}
        autoFocus={autoFocus}
        onFocus={autoFocus ? (event) => event.target.select() : undefined}
        inputMode={numeric ? 'numeric' : undefined}
        maxLength={FIXED_DOC_NAME_MAX}
        spellCheck={false}
        value={draft.text}
        onChange={(event) => draft.change(event.target.value)}
        onBlur={draft.commit}
        onKeyDown={draft.onKeyDown}
        className={cx(
          'field-sizing-content rounded-sm bg-transparent outline-none hover:bg-surface-hover focus:bg-surface focus:shadow-focus aria-invalid:inset-ring aria-invalid:inset-ring-border-danger',
          BOX_CLASS[box],
          className,
        )}
      />
      {rejected && (
        <span
          id={errorId}
          role="alert"
          className="font-sans text-caption font-normal whitespace-normal text-text-danger"
        >
          {editError(rejected, rule)}{' '}
          <OpenExisting
            edit={rejected}
            onOpen={(id) => {
              reset();
              open(id);
            }}
          />
        </span>
      )}
    </span>
  );
}
