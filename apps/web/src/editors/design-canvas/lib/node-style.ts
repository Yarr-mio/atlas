import type { ScreenNodeDesign } from '@polaris/schema';
import type { CSSProperties } from 'react';
import { definedStyle, shapeStyle } from '@/editors/canvas';

// 리뷰(2026-12-17): canvas/lib/design-style과 같은 본문이던 defined를 지우고 canvas의 definedStyle을 쓴다

/** 노드 전체 불투명도(CV-30). 채우기만이 아니라 선 · 글자까지 함께 흐려진다 */
export function nodeOpacity(design: ScreenNodeDesign): CSSProperties {
  return definedStyle({ opacity: design.opacity });
}

/** SVG 도형 · 선 스타일. 불투명도는 노드 전체(nodeOpacity)에 둔다 */
export function svgStyle(design: ScreenNodeDesign): CSSProperties {
  return shapeStyle({ ...design, opacity: undefined });
}

/** 상자(프레임) 스타일: 채우기 · 선 · 모서리. 없는 칸은 테마 기본 */
export function boxStyle(design: ScreenNodeDesign): CSSProperties {
  return definedStyle({
    backgroundColor: design.fill,
    borderColor: design.strokeColor,
    borderWidth: design.strokeWidth,
    borderStyle: design.strokeStyle,
    borderRadius: design.cornerRadius,
  });
}
