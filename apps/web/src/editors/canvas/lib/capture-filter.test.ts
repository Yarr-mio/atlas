import { describe, expect, it } from 'vitest';
import {
  CAPTURE_SKIP_CLASS,
  type CaptureNode,
  keepInCapture,
} from '@/editors/canvas/lib/capture-filter';

const element = (...names: string[]): CaptureNode => ({
  classList: { contains: (name) => names.includes(name) },
});

describe('문서 그림에 넣을 요소', () => {
  it('댓글 층은 뺀다(PDF에 핀 아바타가 찍히지 않는다)', () => {
    expect(keepInCapture(element('absolute', CAPTURE_SKIP_CLASS))).toBe(false);
  });

  it('도구 모음 · 바탕 점 · 범위 선택은 빼고 노드 · 선 · 글자는 넣는다', () => {
    expect(keepInCapture(element('react-flow__panel'))).toBe(false);
    expect(keepInCapture(element('react-flow__background'))).toBe(false);
    expect(keepInCapture(element('react-flow__selection'))).toBe(false);
    expect(keepInCapture(element('react-flow__node'))).toBe(true);
    expect(keepInCapture({})).toBe(true);
  });
});
