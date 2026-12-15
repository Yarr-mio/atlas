const TEXT_FIELD_SELECTOR =
  'input, textarea, select, [contenteditable], [role="tree"]';
const OPEN_DIALOG_SELECTOR = 'dialog[open], [popover]:popover-open';

/** 이 편집기 안(또는 아무것도 잡지 않은 화면)에서, 입력칸 · 레이어 트리 · 창 · 메뉴 밖으로 온 키인지 */
export function isCanvasKey(
  event: KeyboardEvent,
  scope: Element | null,
): boolean {
  const { target } = event;
  if (!(target instanceof Element)) {
    return false;
  }
  if (
    target.closest(TEXT_FIELD_SELECTOR) ||
    document.querySelector(OPEN_DIALOG_SELECTOR)
  ) {
    return false;
  }
  return target === document.body || scope?.contains(target) === true;
}
