import {
  type FlowFont,
  type FlowStepDesign,
  type FlowStrokeStyle,
} from '@polaris/schema';
import type { CSSProperties } from 'react';

/** 글꼴 8종(FL+3) → CSS 글꼴. 받지 않은 글꼴은 기본 글꼴로 보인다 */
export const FONT_FAMILY: Readonly<Record<FlowFont, string>> = {
  system: 'var(--font-sans)',
  gowun_dodum: "'Gowun Dodum', var(--font-sans)",
  gowun_batang: "'Gowun Batang', serif",
  bm_jua: "'BM JUA', 'Jua', var(--font-sans)",
  gaegu: "'Gaegu', var(--font-sans)",
  inter: "'Inter', var(--font-sans)",
  playfair_display: "'Playfair Display', serif",
  ibm_plex_mono: "'IBM Plex Mono', var(--font-mono)",
};

/** 선 스타일 → 점선 간격(선 두께 배수: 칠한 길이 · 빈 길이) */
const DASH_ON = 4;
const DASH_OFF = 3;
const DOT_ON = 1;
const DOT_OFF = 2;
const DASH: Readonly<Record<FlowStrokeStyle, readonly number[]>> = {
  solid: [],
  dashed: [DASH_ON, DASH_OFF],
  dotted: [DOT_ON, DOT_OFF],
};
const DEFAULT_STROKE_WIDTH = 1.5;
const PERCENT = 100;

const defined = (style: CSSProperties): CSSProperties =>
  Object.fromEntries(
    Object.entries(style).filter(([, value]) => value !== undefined),
  );

/** 모양 칸(채우기 · 불투명도 · 선 색 · 두께 · 스타일) → 도형 SVG 스타일. 없는 칸은 테마 기본 [흐름 · 디자인] */
export function shapeStyle(design: FlowStepDesign): CSSProperties {
  const width = design.strokeWidth ?? DEFAULT_STROKE_WIDTH;
  const dash = DASH[design.strokeStyle ?? 'solid'];
  return defined({
    fill: design.fill,
    fillOpacity: design.opacity,
    stroke: design.strokeColor,
    strokeWidth: design.strokeWidth,
    strokeDasharray:
      dash.length > 0 ? dash.map((step) => step * width).join(' ') : undefined,
  });
}

/** 텍스트 칸(글꼴 · 굵기 · 크기 · 행간 · 자간 · 색 · 정렬) → 글자 스타일 [흐름 · 디자인] */
export function textStyle(design: FlowStepDesign): CSSProperties {
  return defined({
    fontFamily: design.font ? FONT_FAMILY[design.font] : undefined,
    fontWeight: design.fontWeight,
    fontSize: design.fontSize,
    lineHeight:
      design.lineHeight === undefined
        ? undefined
        : `${design.lineHeight * PERCENT}%`,
    letterSpacing: design.letterSpacing,
    color: design.textColor,
    textAlign: design.textAlign,
  });
}
