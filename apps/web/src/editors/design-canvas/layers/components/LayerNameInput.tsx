import type { FocusEvent } from 'react';
import { useFinishOnce } from '@/shared/use-finish-once';

const Key = { Enter: 'Enter', Escape: 'Escape' } as const;

export interface LayerNameInputProps {
  /** 지금 이름 */
  initial: string;
  /** 이름이 없을 때 보이는 글자(종류 이름) */
  placeholder: string;
  /** 새 이름. 취소(Esc)면 null */
  onDone: (name: string | null) => void;
}

const selectAll = (event: FocusEvent<HTMLInputElement>) =>
  event.currentTarget.select();

/** 레이어 행 이름 바로 고치기(CV-25 ⌘R · F2): Enter · 바깥 누르기로 쓰고 Esc로 취소 */
export function LayerNameInput({
  initial,
  placeholder,
  onDone,
}: LayerNameInputProps) {
  const finish = useFinishOnce(onDone);
  return (
    <input
      aria-label="레이어 이름"
      defaultValue={initial}
      placeholder={placeholder}
      autoFocus
      onFocus={selectAll}
      onPointerDown={(event) => event.stopPropagation()}
      onClick={(event) => event.stopPropagation()}
      onBlur={(event) => finish(event.currentTarget.value)}
      onKeyDown={(event) => {
        event.stopPropagation();
        if (event.nativeEvent.isComposing) {
          return;
        }
        if (event.key === Key.Enter) {
          finish(event.currentTarget.value);
        } else if (event.key === Key.Escape) {
          finish(null);
        }
      }}
      className="h-6 min-w-0 flex-1 rounded-sm border border-border-focus bg-surface px-1 text-body-sm text-text outline-none"
    />
  );
}
