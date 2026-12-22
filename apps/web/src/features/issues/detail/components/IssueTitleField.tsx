import { ISSUE_TITLE_MAX } from '@polaris/schema';
import type { KeyboardEvent } from 'react';
import { TextConflict } from '@/features/issues/detail/components/TextConflict';
import type { TextField } from '@/features/issues/detail/hooks/use-text-field';
import { Input } from '@/ui';

const ENTER = 'Enter';
const ESCAPE = 'Escape';
const LABEL = '이슈 제목';
const EDIT = '제목 고치기';

export interface IssueTitleFieldProps {
  title: string;
  field: TextField;
  busy: boolean;
}

/** 제목: 누르면 그 자리에서 고친다. Enter · 포커스를 잃으면 저장, Esc는 취소 */
export function IssueTitleField({ title, field, busy }: IssueTitleFieldProps) {
  const keyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === ESCAPE) {
      field.cancel();
      return;
    }
    if (event.key === ENTER && !event.nativeEvent.isComposing) {
      event.preventDefault();
      void field.submit();
    }
  };
  if (!field.editing) {
    return (
      <h1 className="text-h1 font-semibold break-all text-text">
        <button
          type="button"
          title={EDIT}
          className="w-full rounded-sm text-left hover:bg-surface-hover"
          onClick={field.start}
        >
          {title}
        </button>
      </h1>
    );
  }
  return (
    <div className="flex flex-col gap-2">
      <Input
        autoFocus
        aria-label={LABEL}
        value={field.draft ?? ''}
        maxLength={ISSUE_TITLE_MAX}
        error={field.message ?? undefined}
        onChange={(event) => field.change(event.currentTarget.value)}
        onKeyDown={keyDown}
        onBlur={() => {
          if (field.conflict === null) {
            void field.submit();
          }
        }}
      />
      {field.conflict && (
        <TextConflict
          current={field.conflict.title}
          busy={busy}
          onKeepMine={() => void field.keepMine()}
          onTakeCurrent={field.takeCurrent}
        />
      )}
    </div>
  );
}
