import { z } from 'zod';
import {
  ScreenClickAction,
  ScreenNodeDesign,
  ScreenNodeType,
} from './screens.ts';

export const ScreenPointSchema = z.object({
  x: z.number().finite(),
  y: z.number().finite(),
});

export const ScreenRectSchema = z.object({
  x: z.number().finite(),
  y: z.number().finite(),
  width: z.number().min(0).finite(),
  height: z.number().min(0).finite(),
});

const ScreenDesignPatchShape = {
  font: ScreenNodeDesign.shape.font.unwrap().nullable().optional(),
  fontWeight: ScreenNodeDesign.shape.fontWeight.unwrap().nullable().optional(),
  fontSize: ScreenNodeDesign.shape.fontSize.unwrap().nullable().optional(),
  lineHeight: ScreenNodeDesign.shape.lineHeight.unwrap().nullable().optional(),
  letterSpacing: ScreenNodeDesign.shape.letterSpacing
    .unwrap()
    .nullable()
    .optional(),
  textColor: ScreenNodeDesign.shape.textColor.unwrap().nullable().optional(),
  textAlign: ScreenNodeDesign.shape.textAlign.unwrap().nullable().optional(),
  fill: ScreenNodeDesign.shape.fill.unwrap().nullable().optional(),
  opacity: ScreenNodeDesign.shape.opacity.unwrap().nullable().optional(),
  cornerRadius: ScreenNodeDesign.shape.cornerRadius
    .unwrap()
    .nullable()
    .optional(),
  strokeColor: ScreenNodeDesign.shape.strokeColor
    .unwrap()
    .nullable()
    .optional(),
  strokeWidth: ScreenNodeDesign.shape.strokeWidth
    .unwrap()
    .nullable()
    .optional(),
  strokeStyle: ScreenNodeDesign.shape.strokeStyle
    .unwrap()
    .nullable()
    .optional(),
  imageCategory: ScreenNodeDesign.shape.imageCategory
    .unwrap()
    .nullable()
    .optional(),
};

const MIN_STROKE_POINTS = 2;

export const ScreenNodePatchSchema = z.object({
  name: z.string().optional(),
  text: z.string().optional(),
  points: z.array(ScreenPointSchema).min(MIN_STROKE_POINTS).optional(),
  asset: z.string().optional(),
  screenId: z.string().optional(),
  screenPath: z.string().optional(),
  ...ScreenDesignPatchShape,
});

const REF_ID_MAX = 64;

/** 화면 설계 캔버스 도형 · 프레임 · 텍스트 · 클릭 전환 편집 연산(W14-08) */
export const ScreenCanvasEditOp = z.discriminatedUnion('op', [
  z.object({
    op: z.literal('add_node'),
    ref: z.string().min(1).max(REF_ID_MAX).optional(),
    type: ScreenNodeType,
    parent: z.uuid().nullable().optional(),
    parentRef: z.string().min(1).max(REF_ID_MAX).optional(),
    rect: ScreenRectSchema,
    name: z.string().optional(),
    text: z.string().optional(),
    points: z.array(ScreenPointSchema).min(MIN_STROKE_POINTS).optional(),
    asset: z.string().optional(),
    screenId: z.string().optional(),
    screenPath: z.string().optional(),
    design: ScreenNodeDesign.optional(),
    start: z.boolean().optional(),
    clickAction: ScreenClickAction.optional(),
    clickTarget: z.uuid().optional(),
    clickTargetRef: z.string().min(1).max(REF_ID_MAX).optional(),
  }),
  z.object({
    op: z.literal('update_node'),
    nodeId: z.uuid(),
    rect: ScreenRectSchema.partial().optional(),
    patch: ScreenNodePatchSchema.optional(),
  }),
  z.object({
    op: z.literal('move_node'),
    nodeId: z.uuid(),
    parent: z.uuid().nullable(),
    index: z.number().int().min(0).optional(),
  }),
  z.object({
    op: z.literal('set_click_action'),
    nodeId: z.uuid(),
    action: ScreenClickAction,
    target: z.uuid().optional(),
  }),
  z.object({
    op: z.literal('set_start_screen'),
    frameId: z.uuid().nullable(),
  }),
  z.object({
    op: z.literal('delete_nodes'),
    nodeIds: z.array(z.uuid()).min(1),
  }),
]);
export type ScreenCanvasEditOp = z.infer<typeof ScreenCanvasEditOp>;
