import type { FlowStepDesignPatch } from '@polaris/doc-model';
import type { FlowStepDesign } from '@polaris/schema';

/** 디자인 속성 칸이 읽는 값(흐름 단계 FL-8 · 디자인 캔버스 CV-30 공통) */
export type DesignValues = FlowStepDesign;

/** 칸 단위로 쓴다. null이면 그 칸을 지워 기본 모양으로 */
export type DesignWrite = (patch: FlowStepDesignPatch) => void;

/** 모양 칸 */
export const ShapeField = {
  Fill: 'fill',
  Opacity: 'opacity',
  CornerRadius: 'cornerRadius',
  StrokeColor: 'strokeColor',
  StrokeWidth: 'strokeWidth',
  StrokeStyle: 'strokeStyle',
} as const;
export type ShapeField = (typeof ShapeField)[keyof typeof ShapeField];

export const ALL_SHAPE_FIELDS: ReadonlySet<ShapeField> = new Set(
  Object.values(ShapeField),
);
