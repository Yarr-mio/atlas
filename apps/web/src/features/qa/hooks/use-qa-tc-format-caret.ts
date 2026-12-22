import { useLayoutEffect } from 'react';
import { qaTcFormatCaret } from '@/features/qa/lib/qa-tc-cell-format';

/** 서식 기호 사이에 커서를 두고 바로 입력하게 함 */
export function useQaTcFormatCaret(label: string, value: string): boolean {
  const caret = qaTcFormatCaret(value);
  useLayoutEffect(() => {
    if (caret === null) {
      return;
    }
    const field = document.querySelector(`[aria-label="${CSS.escape(label)}"]`);
    if (
      field instanceof HTMLTextAreaElement ||
      field instanceof HTMLInputElement
    ) {
      field.focus();
      field.setSelectionRange(caret, caret);
    }
  }, [caret, label, value]);
  return caret !== null;
}
