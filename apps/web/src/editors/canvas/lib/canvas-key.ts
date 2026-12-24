import { isEditorTarget } from '@/shared/editor-target';

/** 이 캔버스(또는 아무것도 잡지 않은 화면)에서, 입력칸 · 열린 창 밖으로 온 조합 없는 키인지 */
export function isCanvasKey(
  event: KeyboardEvent,
  scope: Element | null,
): boolean {
  return (
    !event.defaultPrevented &&
    !event.repeat &&
    !event.isComposing &&
    !event.metaKey &&
    !event.ctrlKey &&
    !event.altKey &&
    isEditorTarget(event.target, scope)
  );
}
