import {
  type FlowFont,
  type FlowStepDesign,
  type FlowStrokeStyle,
} from '@polaris/schema';
import type { CSSProperties } from 'react';
import { PERCENT } from '@/editors/canvas/lib/canvas-config';
import { type WebFont, webFontFamily } from '@/shared/fonts';

/** 글꼴 8종(FL+3) → 웹 글꼴. 시스템 기본은 받지 않는다 */
const FLOW_WEB_FONT: Readonly<Record<FlowFont, WebFont | null>> = {
  system: null,
  gowun_dodum: 'gowun_dodum',
  gowun_batang: 'gowun_batang',
  bm_jua: 'jua',
  gaegu: 'gaegu',
  inter: 'inter',
  playfair_display: 'playfair_display',
  ibm_plex_mono: 'ibm_plex_mono',
};
const SYSTEM_FONT_FAMILY = 'var(--font-sans)';

/** 단계가 쓰는 웹 글꼴. 고르지 않았거나 시스템 기본이면 null */
export const flowWebFont = (font: FlowFont | undefined): WebFont | null =>
  font ? FLOW_WEB_FONT[font] : null;

function fontFamily(font: FlowFont): string {
  const webFont = FLOW_WEB_FONT[font];
  return webFont ? webFontFamily(webFont) : SYSTEM_FONT_FAMILY;
}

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
/** 선 두께 칸이 비었을 때 테마 기본 선 두께(px) */
export const DEFAULT_STROKE_WIDTH = 1.5;

/** 값이 없는(undefined) 칸을 뺀 스타일. 빈 칸은 테마 기본을 따르게 한다 */
export const definedStyle = (style: CSSProperties): CSSProperties =>
  Object.fromEntries(
    Object.entries(style).filter(([, value]) => value !== undefined),
  );

/** 선 스타일 칸 → 점선 간격(px). 실선이면 빈 목록. 두께 칸이 비었으면 테마 기본 두께 기준 [흐름 · 디자인 · PNG 내보내기] */
export function strokeDash(design: FlowStepDesign): number[] {
  const width = design.strokeWidth ?? DEFAULT_STROKE_WIDTH;
  return DASH[design.strokeStyle ?? 'solid'].map((step) => step * width);
}

/** 모양 칸(채우기 · 불투명도 · 선 색 · 두께 · 스타일) → 도형 SVG 스타일. 없는 칸은 테마 기본 [흐름 · 디자인] */
export function shapeStyle(design: FlowStepDesign): CSSProperties {
  const dash = strokeDash(design);
  return definedStyle({
    fill: design.fill,
    fillOpacity: design.opacity,
    stroke: design.strokeColor,
    strokeWidth: design.strokeWidth,
    strokeDasharray: dash.length > 0 ? dash.join(' ') : undefined,
  });
}

/** 텍스트 칸(글꼴 · 굵기 · 크기 · 행간 · 자간 · 색 · 정렬) → 글자 스타일 [흐름 · 디자인] */
export function textStyle(design: FlowStepDesign): CSSProperties {
  return definedStyle({
    fontFamily: design.font ? fontFamily(design.font) : undefined,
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
