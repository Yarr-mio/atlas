// 리뷰(2026-12-17): 흐름 · 디자인 캔버스(도구 · 고르기 · 명령 · 이미지 붙여넣기) · 되돌리기가 각자 두던 "입력칸 · 열린 창 밖에서 온 입력인지" 판정과 선택자를 한곳에 모았다

/** 글자를 받는 칸. 여기서 온 키 · 붙여넣기는 편집기 단축키가 아니라 글자 편집 몫이다 */
export const TEXT_FIELD_SELECTOR = 'input, textarea, select, [contenteditable]';
/** 열린 창 · 메뉴. 열려 있으면 편집기 단축키를 쉰다 */
export const OPEN_DIALOG_SELECTOR = 'dialog[open], [popover]:popover-open';

export interface EditorTargetOptions {
  /** 입력을 넘기지 않을 곳. 기본은 글자 칸 */
  readonly textFields?: string;
  /** 열려 있으면 입력을 넘기지 않을 창. 기본은 창 · 메뉴 */
  readonly openDialogs?: string;
}

/** 이 편집기 안(또는 아무것도 잡지 않은 화면)에서, 입력칸 · 열린 창 밖으로 온 입력인지 */
export function isEditorTarget(
  target: EventTarget | null,
  scope: Element | null,
  {
    textFields = TEXT_FIELD_SELECTOR,
    openDialogs = OPEN_DIALOG_SELECTOR,
  }: EditorTargetOptions = {},
): boolean {
  if (!(target instanceof Element)) {
    return false;
  }
  if (target.closest(textFields) || document.querySelector(openDialogs)) {
    return false;
  }
  return target === document.body || scope?.contains(target) === true;
}
