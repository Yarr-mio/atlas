import type { EditorView } from 'prosemirror-view';

export interface OverlayBox {
  top: number;
  left: number;
  bottom: number;
}

/** 편집기 왼쪽 위 기준 상자. 편집기 위에 띄우는 메뉴 · 도구 모음 자리를 잡는다 */
export function boxWithinEditor(view: EditorView, rect: DOMRect): OverlayBox {
  const base = view.dom.getBoundingClientRect();
  return {
    top: rect.top - base.top,
    left: rect.left - base.left,
    bottom: rect.bottom - base.top,
  };
}

/** 문서 위치 pos의 글자 상자 */
export function caretBox(view: EditorView, pos: number): OverlayBox {
  const coords = view.coordsAtPos(pos);
  return boxWithinEditor(
    view,
    new DOMRect(coords.left, coords.top, 0, coords.bottom - coords.top),
  );
}
