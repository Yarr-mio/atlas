const TEXT_FIELD_SELECTOR = 'input, textarea, select, [contenteditable]';
const OPEN_DIALOG_SELECTOR = 'dialog[open], [popover]:popover-open';

/**
 * 편집 명령 키 · 클립보드 이벤트가 이 편집기 몫인지: 편집기 안(레이어 열 포함) 또는 아무것도 잡지 않은 화면에서,
 * 입력칸 · 창 · 메뉴 밖으로 왔다. 입력칸에서는 글자 편집이 먼저다
 */
export function isCommandTarget(
  target: EventTarget | null,
  scope: Element | null,
): boolean {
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
