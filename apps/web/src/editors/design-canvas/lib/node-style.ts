import type { ScreenNodeDesign } from '@polaris/schema';
import type { CSSProperties } from 'react';
import { shapeStyle } from '@/editors/canvas';

const defined = (style: CSSProperties): CSSProperties =>
  Object.fromEntries(
    Object.entries(style).filter(([, value]) => value !== undefined),
  );

/** 노드 전체 불투명도(CV-30). 채우기만이 아니라 선 · 글자까지 함께 흐려진다 */
export function nodeOpacity(design: ScreenNodeDesign): CSSProperties {
  return defined({ opacity: design.opacity });
}

/** SVG 도형 · 선 스타일. 불투명도는 노드 전체(nodeOpacity)에 둔다 */
export function svgStyle(design: ScreenNodeDesign): CSSProperties {
  return shapeStyle({ ...design, opacity: undefined });
}

/** 상자(프레임) 스타일: 채우기 · 선 · 모서리. 없는 칸은 테마 기본 */
export function boxStyle(design: ScreenNodeDesign): CSSProperties {
  return defined({
    backgroundColor: design.fill,
    borderColor: design.strokeColor,
    borderWidth: design.strokeWidth,
    borderStyle: design.strokeStyle,
    borderRadius: design.cornerRadius,
  });
}
