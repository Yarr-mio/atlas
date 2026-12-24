import { useState } from 'react';
import { slashQuery } from '@/features/qa/lib/qa-tc-slash';

interface SlashSession {
  /** `/` 입력 시점의 커서, 입력칸 교체 뒤 복원용 */
  caret: number | null;
  open: boolean;
}

export interface QaTcSlash {
  /** `/` 입력이나 남은 `/` 수정부터 칸을 벗어나거나 항목을 고를 때까지 */
  active: boolean;
  open: boolean;
  caret: number | null;
  track: (next: string, previous: string) => void;
  dismiss: () => void;
  end: () => void;
}

function focusedCaret(): number | null {
  const field = document.activeElement;
  return field instanceof HTMLInputElement ||
    field instanceof HTMLTextAreaElement
    ? field.selectionStart
    : null;
}

/** 저장된 값이 아닌 직접 입력 기준의 `/` 메뉴 열림 상태 */
export function useQaTcSlash(): QaTcSlash {
  const [session, setSession] = useState<SlashSession | null>(null);
  const setOpen = (open: boolean) =>
    setSession((current) => current && { ...current, open });
  return {
    active: session !== null,
    open: session?.open === true,
    caret: session?.caret ?? null,
    track: (next, previous) => {
      const open = slashQuery(next) !== null;
      const caret = focusedCaret();
      setSession((current) =>
        current || open || slashQuery(previous) !== null
          ? { caret: current?.caret ?? caret, open }
          : null,
      );
    },
    dismiss: () => setOpen(false),
    end: () => setSession(null),
  };
}
