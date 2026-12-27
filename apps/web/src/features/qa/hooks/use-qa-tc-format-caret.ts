import { useLayoutEffect } from 'react';
import { qaTcFormatCaret } from '@/features/qa/lib/qa-tc-cell-format';

function cellField(label: string) {
  const field = document.querySelector(`[aria-label="${CSS.escape(label)}"]`);
  return field instanceof HTMLTextAreaElement ||
    field instanceof HTMLInputElement
    ? field
    : null;
}

/** 서식 보기에서 편집으로 바뀐 입력칸의 글 끝에 커서 배치 */
export function useQaTcEditFocus(label: string, editing: boolean) {
  useLayoutEffect(() => {
    const focused = document.activeElement?.getAttribute('aria-label');
    if (!editing || focused === label) {
      return;
    }
    const field = cellField(label);
    field?.focus();
    field?.setSelectionRange(field.value.length, field.value.length);
  }, [editing, label]);
}

/** 서식 기호 사이에 커서를 두고 바로 입력하게 함 */
export function useQaTcFormatCaret(label: string, value: string): boolean {
  const caret = qaTcFormatCaret(value);
  useLayoutEffect(() => {
    if (caret === null) {
      return;
    }
    const field = cellField(label);
    field?.focus();
    field?.setSelectionRange(caret, caret);
  }, [caret, label, value]);
  return caret !== null;
}
