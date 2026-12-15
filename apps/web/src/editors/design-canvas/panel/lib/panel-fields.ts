import { ScreenNodeType } from '@polaris/schema';
import { ShapeField } from '@/editors/canvas';

const BOX: ReadonlySet<ShapeField> = new Set(Object.values(ShapeField));
const ROUND: ReadonlySet<ShapeField> = new Set(
  [...BOX].filter((field) => field !== ShapeField.CornerRadius),
);
const LINE: ReadonlySet<ShapeField> = new Set([
  ShapeField.Opacity,
  ShapeField.StrokeColor,
  ShapeField.StrokeWidth,
  ShapeField.StrokeStyle,
]);
const OPACITY: ReadonlySet<ShapeField> = new Set([ShapeField.Opacity]);
const NONE: ReadonlySet<ShapeField> = new Set();

/** 종류마다 캔버스가 실제로 그리는 모양 칸(CV-30 "종류에 맞는 칸만") */
export const SHAPE_FIELDS: Readonly<
  Record<ScreenNodeType, ReadonlySet<ShapeField>>
> = {
  frame: BOX,
  group: NONE,
  rectangle: BOX,
  ellipse: ROUND,
  diamond: ROUND,
  line: LINE,
  arrow: LINE,
  freehand: LINE,
  text: OPACITY,
  image: BOX,
};

/** 텍스트 칸(글꼴 · 굵기 …)을 가진 종류 */
export const hasTextFields = (type: ScreenNodeType) =>
  type === ScreenNodeType.enum.text;

/** 이미지 분류 칸을 가진 종류 */
export const hasImageCategory = (type: ScreenNodeType) =>
  type === ScreenNodeType.enum.image;
