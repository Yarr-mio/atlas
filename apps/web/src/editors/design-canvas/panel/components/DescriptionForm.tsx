import type { ScreenDescriptionText } from '@polaris/doc-model';
import { type FormEvent, type KeyboardEvent, useState } from 'react';
import { Button, Input, TextArea } from '@/ui';

const EMPTY: ScreenDescriptionText = { title: '', body: '' };
const ESCAPE = 'Escape';

export interface DescriptionFormProps {
  /** 고칠 때 처음 값 */
  initial?: ScreenDescriptionText;
  submitLabel: string;
  /** 단추 왼쪽 안내(예: 다음 번호 핀) */
  hint?: string;
  /** 빈 제목 · 내용도 쓸 수 있는지(고칠 때). 아니면 둘 다 비면 단추가 꺼진다 */
  allowEmpty?: boolean;
  autoFocus?: boolean;
  onSubmit: (text: ScreenDescriptionText) => void;
  /** 있으면 `취소` 단추를 두고 Esc로도 부른다 */
  onCancel?: () => void;
}

interface FormActionsProps {
  submitLabel: string;
  hint: string | undefined;
  disabled: boolean;
  onCancel: (() => void) | undefined;
}

/** 안내 글과 `취소` · 제출 단추 */
function FormActions({
  submitLabel,
  hint,
  disabled,
  onCancel,
}: FormActionsProps) {
  return (
    <div className="flex items-center gap-2">
      {hint && <p className="flex-1 text-caption text-text-tertiary">{hint}</p>}
      <div className="ml-auto flex gap-1">
        {onCancel && (
          <Button variant="ghost" size="sm" onClick={onCancel}>
            취소
          </Button>
        )}
        <Button type="submit" size="sm" disabled={disabled}>
          {submitLabel}
        </Button>
      </div>
    </div>
  );
}

/** 디스크립션 제목 · 내용 입력칸(C05 패널). 더하고 나면 비운다 */
export function DescriptionForm({
  initial = EMPTY,
  submitLabel,
  hint,
  allowEmpty = false,
  autoFocus = false,
  onSubmit,
  onCancel,
}: DescriptionFormProps) {
  const [text, setText] = useState(initial);
  const trimmed = { title: text.title.trim(), body: text.body.trim() };
  const empty = trimmed.title === '' && trimmed.body === '';
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (allowEmpty || !empty) {
      onSubmit(trimmed);
      setText(EMPTY);
    }
  };
  const cancelOnEscape = (event: KeyboardEvent) => {
    if (event.key === ESCAPE && onCancel) {
      event.stopPropagation();
      onCancel();
    }
  };
  return (
    <form
      className="flex flex-col gap-2"
      onSubmit={submit}
      onKeyDown={cancelOnEscape}
    >
      <Input
        aria-label="디스크립션 제목"
        placeholder="제목"
        value={text.title}
        autoFocus={autoFocus}
        onChange={(event) => setText({ ...text, title: event.target.value })}
      />
      <TextArea
        aria-label="디스크립션 내용"
        placeholder="내용을 입력하세요"
        value={text.body}
        onChange={(event) => setText({ ...text, body: event.target.value })}
      />
      <FormActions
        submitLabel={submitLabel}
        hint={hint}
        disabled={!allowEmpty && empty}
        onCancel={onCancel}
      />
    </form>
  );
}
