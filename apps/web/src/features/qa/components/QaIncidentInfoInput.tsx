import {
  QA_INCIDENT_INFO_MAX,
  type QaIncidentInfoField,
} from '@polaris/schema';
import { useId, useLayoutEffect, useRef } from 'react';
import { QaTcMentionList } from '@/features/qa/components/QaTcMentionList';
import { useQaTcMentionInput } from '@/features/qa/hooks/use-qa-tc-mention-input';
import { formatIncidentTime } from '@/features/qa/lib/incident-time';

const EMPTY_HINT = '입력';
const NOT_CSS_NAME = /[^a-zA-Z0-9_-]/g;

export interface QaIncidentInfoInputProps {
  field: QaIncidentInfoField;
  /** 멘션 표기를 포함한 저장 값 */
  value: string;
  onWrite: (value: string) => void;
}

/** 멘션 입력에 시각 형식과 커서 유지를 더함 */
function useInfoInput({
  field: { time },
  value,
  onWrite,
}: QaIncidentInfoInputProps) {
  const ref = useRef<HTMLInputElement>(null);
  const caretRef = useRef<number | null>(null);
  const input = useQaTcMentionInput({
    remote: value,
    onWrite,
    maxLength: QA_INCIDENT_INFO_MAX,
    enabled: true,
  });

  // 형식을 맞추며 글이 길어지면 커서가 끝으로 튀어 다시 둠
  useLayoutEffect(() => {
    if (caretRef.current !== null) {
      ref.current?.setSelectionRange(caretRef.current, caretRef.current);
      caretRef.current = null;
    }
  });

  const caretOf = (target: HTMLInputElement) =>
    target.selectionStart ?? target.value.length;

  return {
    ref,
    input,
    track: (target: HTMLInputElement) =>
      input.trackQuery(target.value, caretOf(target)),
    /** 한글 조합 중에는 형식을 맞추지 않음, 조합이 끊기는 것 방지 */
    typed: (target: HTMLInputElement, composing: boolean): string => {
      if (!time || composing) {
        return target.value;
      }
      const next = formatIncidentTime(time, input.view.text, {
        text: target.value,
        caret: caretOf(target),
      });
      caretRef.current = next.caret;
      return next.text;
    },
    pick: (member: Parameters<typeof input.pick>[0]) => {
      caretRef.current = input.pick(member) ?? null;
    },
  };
}

/** 문서 정보 글 입력, `@` 멘션과 숫자만 쳐도 맞춰지는 시각 형식 */
export function QaIncidentInfoInput(props: QaIncidentInfoInputProps) {
  const { label, placeholder = EMPTY_HINT } = props.field;
  const anchor = `--incident-info-${useId().replace(NOT_CSS_NAME, '')}`;
  const { ref, input, track, typed, pick } = useInfoInput(props);
  return (
    <>
      <input
        ref={ref}
        aria-label={label}
        style={{ anchorName: anchor }}
        className="block h-5 w-full bg-transparent text-text outline-none placeholder:text-caption/5 placeholder:text-text-placeholder"
        placeholder={placeholder}
        maxLength={QA_INCIDENT_INFO_MAX}
        value={input.view.text}
        onChange={({ currentTarget, nativeEvent }) => {
          const composing =
            nativeEvent instanceof InputEvent && nativeEvent.isComposing;
          input.change(typed(currentTarget, composing));
          track(currentTarget);
        }}
        onCompositionStart={input.compositionStart}
        onCompositionEnd={({ currentTarget }) =>
          input.compositionEnd(typed(currentTarget, false))
        }
        onKeyDown={(event) => input.onKeyDown(event)?.()}
        onKeyUp={({ currentTarget }) => track(currentTarget)}
        onClick={({ currentTarget }) => track(currentTarget)}
        onBlur={input.blur}
      />
      {input.query && (
        <QaTcMentionList
          query={input.query.query}
          active={input.active}
          anchor={anchor}
          onPick={pick}
          onDismiss={input.closeList}
        />
      )}
    </>
  );
}
