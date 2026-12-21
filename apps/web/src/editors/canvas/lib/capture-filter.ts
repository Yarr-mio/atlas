/** 화면에만 있고 문서 그림(PDF)에는 넣지 않는 층의 표시 클래스: 댓글 층(핀 · 창) */
export const CAPTURE_SKIP_CLASS = 'canvas-capture-skip';

/** 그림에 넣지 않는 떠 있는 것: 도구 모음 · 확대 조절 · 바탕 점 · 범위 선택 · 댓글 층 */
const SKIPPED_CLASSES = [
  'react-flow__panel',
  'react-flow__background',
  'react-flow__nodesselection',
  'react-flow__selection',
  CAPTURE_SKIP_CLASS,
] as const;

/** 그림이 받는 노드. 글자 노드에는 classList가 없다 */
export interface CaptureNode {
  readonly classList?: { contains: (name: string) => boolean };
}

/** 문서 그림에 이 요소를 넣는가(빼는 층이면 그 안 전체가 빠진다) */
export const keepInCapture = (element: CaptureNode): boolean =>
  !SKIPPED_CLASSES.some((name) => element.classList?.contains(name));
