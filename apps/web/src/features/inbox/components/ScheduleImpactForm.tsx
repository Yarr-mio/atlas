import { type KeyboardEvent, useState } from 'react';
import { SCHEDULE_IMPACT_NOTE_MAX_LENGTH } from '@/features/inbox/lib/plan-change-contract';
import { isComposingKey } from '@/shared/composing-key';
import { Button, Input } from '@/ui';

const ENTER = 'Enter';
const LABEL = '일정 영향 메모';
const PLACEHOLDER = '예: 저장 API 응답이 바뀌어 3일 늦어짐';
const REQUIRED = '일정에 어떤 영향이 있는지 적어 주세요.';

export interface ScheduleImpactFormProps {
  /** 이미 적은 메모. 처음이면 빈 글 */
  initial: string;
  busy: boolean;
  onSubmit: (note: string) => void;
  onCancel: () => void;
}

/** `일정 영향 있음`의 메모 한 줄(CD-23). 비어 있으면 보내지 않고 까닭을 보인다. Enter로 보내되 한글 조합 중에는 보내지 않는다 */
export function ScheduleImpactForm({
  initial,
  busy,
  onSubmit,
  onCancel,
}: ScheduleImpactFormProps) {
  const [note, setNote] = useState(initial);
  const [refused, setRefused] = useState(false);
  const submit = () => {
    const value = note.trim();
    setRefused(value === '');
    if (value !== '' && !busy) {
      onSubmit(value);
    }
  };
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === ENTER && !isComposingKey(event)) {
      event.preventDefault();
      submit();
    }
  };
  return (
    <div className="flex flex-col gap-2">
      <Input
        autoFocus
        label={LABEL}
        placeholder={PLACEHOLDER}
        value={note}
        maxLength={SCHEDULE_IMPACT_NOTE_MAX_LENGTH}
        {...(refused ? { error: REQUIRED } : {})}
        onChange={(event) => {
          setNote(event.target.value);
          setRefused(false);
        }}
        onKeyDown={onKeyDown}
      />
      <div className="flex justify-end gap-2">
        <Button variant="secondary" size="sm" onClick={onCancel}>
          취소
        </Button>
        <Button size="sm" disabled={busy} onClick={submit}>
          보내기
        </Button>
      </div>
    </div>
  );
}
