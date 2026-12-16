import type { ScreenNodeView } from '@polaris/doc-model';
import { type FlowTextAlign, type ScreenNodeDesign } from '@polaris/schema';
import { flowWebFont } from '@/editors/canvas';
import type { ExportTheme } from '@/editors/design-canvas/export/lib/export-theme';
import { textLines } from '@/editors/design-canvas/export/lib/text-lines';
import { webFontFamily } from '@/shared/fonts';
import { HALF } from '@/shared/geometry';

/** 굵기 칸이 비었을 때(본문 글자) */
const NORMAL_WEIGHT = 400;

/** 정렬 → 줄의 기준 x(상자 너비 비율) */
const ALIGN_AT: Readonly<Record<FlowTextAlign, number>> = {
  left: 0,
  center: 1 / HALF,
  right: 1,
};

/** 텍스트 칸 → 캔버스 2D 글꼴 문자열(TextNode의 textStyle과 같은 값) */
export function textFont(design: ScreenNodeDesign, theme: ExportTheme): string {
  const web = flowWebFont(design.font);
  const family = web ? webFontFamily(web) : theme.fontFamily;
  const size = design.fontSize ?? theme.fontSize;
  return `${design.fontWeight ?? NORMAL_WEIGHT} ${size}px ${family}`;
}

/** 행간 칸은 글자 크기 배수, 비었으면 본문 행간(px) */
function lineHeightOf(design: ScreenNodeDesign, theme: ExportTheme): number {
  const size = design.fontSize ?? theme.fontSize;
  return design.lineHeight === undefined
    ? theme.lineHeight
    : design.lineHeight * size;
}

/** 텍스트(TextNode와 같다): 상자 너비 안에서 줄을 나누고, 줄 높이 가운데에 글자를 놓는다 */
export function drawText(
  ctx: CanvasRenderingContext2D,
  node: ScreenNodeView,
  theme: ExportTheme,
): void {
  const { design } = node;
  ctx.font = textFont(design, theme);
  ctx.letterSpacing = `${design.letterSpacing ?? 0}px`;
  ctx.fillStyle = design.textColor ?? theme.text;
  const align = design.textAlign ?? 'left';
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  const lineHeight = lineHeightOf(design, theme);
  const x = node.width * ALIGN_AT[align];
  textLines(
    node.text ?? '',
    (text) => ctx.measureText(text).width,
    node.width,
  ).forEach((line, index) =>
    ctx.fillText(line, x, lineHeight * index + lineHeight / HALF),
  );
}
