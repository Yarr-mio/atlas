import { z } from 'zod';
import {
  SCREEN_STROKE_TYPES,
  ScreenClickAction,
  ScreenNodeDesign,
  ScreenNodeType,
} from './screens.ts';

const MIN_STROKE_POINTS = 2;
const REF_ID_MAX = 64;

/** 에이전트가 tools/list로 받는 칸 설명. 저장 규칙은 screens.ts의 Node와 같다(#462) */
const RECT_X_NOTE =
  '부모의 왼쪽 위에서 오른쪽으로 떨어진 거리(px). 부모가 없는 최상위 노드만 캔버스 기준';
const RECT_Y_NOTE =
  '부모의 왼쪽 위에서 아래로 떨어진 거리(px). 부모가 없는 최상위 노드만 캔버스 기준';
const POINTS_NOTE = '선이 지나는 점. 좌표는 이 노드의 왼쪽 위 기준';
const MOVE_PARENT_NOTE =
  '새 부모(null이면 최상위). 캔버스에서 보이는 자리는 그대로이고 x · y는 새 부모 기준으로 자동 변환';

export const ScreenPointSchema = z.strictObject({
  x: z.number().finite(),
  y: z.number().finite(),
});

const StrokePoints = z
  .array(ScreenPointSchema)
  .min(MIN_STROKE_POINTS)
  .describe(POINTS_NOTE);

export const ScreenRectSchema = z.strictObject({
  x: z.number().finite().describe(RECT_X_NOTE),
  y: z.number().finite().describe(RECT_Y_NOTE),
  width: z.number().min(0).finite(),
  height: z.number().min(0).finite(),
});

export const ScreenNodeDesignStrict = ScreenNodeDesign.strict();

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

export const ScreenNodePatchSchema = z.strictObject({
  name: z.string().optional(),
  text: z.string().optional(),
  points: StrokePoints.optional(),
  asset: z.string().optional(),
  screenId: z.string().optional(),
  screenPath: z.string().optional(),
  ...ScreenDesignPatchShape,
});

export const AddScreenNodeOpSchema = z.strictObject({
  op: z.literal('add_node'),
  ref: z.string().min(1).max(REF_ID_MAX).optional(),
  type: ScreenNodeType,
  parent: z.uuid().nullable().optional(),
  parentRef: z.string().min(1).max(REF_ID_MAX).optional(),
  rect: ScreenRectSchema,
  name: z.string().optional(),
  text: z.string().optional(),
  points: StrokePoints.optional(),
  asset: z.string().optional(),
  screenId: z.string().optional(),
  screenPath: z.string().optional(),
  design: ScreenNodeDesignStrict.optional(),
  start: z.boolean().optional(),
  clickAction: ScreenClickAction.optional(),
  clickTarget: z.uuid().optional(),
  clickTargetRef: z.string().min(1).max(REF_ID_MAX).optional(),
});

export const UpdateScreenNodeOpSchema = z.strictObject({
  op: z.literal('update_node'),
  nodeId: z.uuid(),
  rect: ScreenRectSchema.partial().optional(),
  patch: ScreenNodePatchSchema.optional(),
});

export const MoveScreenNodeOpSchema = z.strictObject({
  op: z.literal('move_node'),
  nodeId: z.uuid(),
  parent: z.uuid().nullable().describe(MOVE_PARENT_NOTE),
  index: z.number().int().min(0).optional(),
});

export const SetClickActionOpSchema = z.strictObject({
  op: z.literal('set_click_action'),
  nodeId: z.uuid(),
  action: ScreenClickAction,
  target: z.uuid().optional(),
});

export const SetStartScreenOpSchema = z.strictObject({
  op: z.literal('set_start_screen'),
  frameId: z.uuid().nullable(),
});

export const DeleteScreenNodesOpSchema = z.strictObject({
  op: z.literal('delete_nodes'),
  nodeIds: z.array(z.uuid()).min(1),
});

export const ScreenCanvasEditOpOptions = [
  AddScreenNodeOpSchema,
  UpdateScreenNodeOpSchema,
  MoveScreenNodeOpSchema,
  SetClickActionOpSchema,
  SetStartScreenOpSchema,
  DeleteScreenNodesOpSchema,
] as const;

const ScreenCanvasEditOpBase = z.discriminatedUnion('op', [
  ...ScreenCanvasEditOpOptions,
]);
export type ScreenCanvasEditOp = z.infer<typeof ScreenCanvasEditOpBase>;

function addIssue(ctx: z.RefinementCtx, message: string): void {
  ctx.addIssue({ code: z.ZodIssueCode.custom, message });
}

function hasDefinedKey(obj: Record<string, unknown> | undefined): boolean {
  return obj !== undefined && Object.values(obj).some((v) => v !== undefined);
}

function checkAddFieldRule(
  cond: boolean,
  message: string,
  ctx: z.RefinementCtx,
): void {
  if (cond) {
    addIssue(ctx, message);
  }
}

function validateAddNodeTypeFields(
  op: z.infer<typeof AddScreenNodeOpSchema>,
  ctx: z.RefinementCtx,
): void {
  const isFrame = op.type === ScreenNodeType.enum.frame;
  const hasFrameOnly =
    op.screenId !== undefined ||
    op.screenPath !== undefined ||
    op.start === true;
  const hasParent =
    (op.parent !== undefined && op.parent !== null) ||
    op.parentRef !== undefined;
  checkAddFieldRule(
    op.text !== undefined && op.type !== ScreenNodeType.enum.text,
    `${op.type} 노드에는 text 칸을 쓸 수 없습니다.`,
    ctx,
  );
  checkAddFieldRule(
    op.points !== undefined && !SCREEN_STROKE_TYPES.has(op.type),
    `${op.type} 노드에는 points 칸을 쓸 수 없습니다.`,
    ctx,
  );
  checkAddFieldRule(
    op.asset !== undefined && op.type !== ScreenNodeType.enum.image,
    `${op.type} 노드에는 asset 칸을 쓸 수 없습니다.`,
    ctx,
  );
  checkAddFieldRule(
    hasFrameOnly && !isFrame,
    `${op.type} 노드에는 screenId · screenPath · start를 쓸 수 없습니다.`,
    ctx,
  );
  checkAddFieldRule(
    op.start === true && hasParent,
    '최상위 프레임만 시작 화면으로 지정할 수 있습니다.',
    ctx,
  );
}

function validateAddNodeRefsAndClick(
  op: z.infer<typeof AddScreenNodeOpSchema>,
  ctx: z.RefinementCtx,
): void {
  if (op.parent !== undefined && op.parentRef !== undefined) {
    addIssue(ctx, 'parent와 parentRef는 함께 지정할 수 없습니다.');
  }
  if (op.clickTarget !== undefined && op.clickTargetRef !== undefined) {
    addIssue(ctx, 'clickTarget과 clickTargetRef는 함께 지정할 수 없습니다.');
  }
  const hasClickTarget =
    op.clickTarget !== undefined || op.clickTargetRef !== undefined;
  if (op.clickAction === ScreenClickAction.enum.navigate && !hasClickTarget) {
    addIssue(
      ctx,
      'navigate 클릭 동작에는 clickTarget 또는 clickTargetRef가 필요합니다.',
    );
  }
  if (op.clickAction !== ScreenClickAction.enum.navigate && hasClickTarget) {
    addIssue(
      ctx,
      'clickTarget · clickTargetRef는 clickAction=navigate일 때만 쓸 수 있습니다.',
    );
  }
}

/** 캔버스 편집 연산의 종류별 허용 칸 · 클릭 조합 · 빈 수정 검증(#34 #35 #37 #39) */
export function refineScreenCanvasOp(
  op: { op: string },
  ctx: z.RefinementCtx,
): void {
  if (op.op === AddScreenNodeOpSchema.shape.op.value) {
    const add = op as z.infer<typeof AddScreenNodeOpSchema>;
    validateAddNodeTypeFields(add, ctx);
    validateAddNodeRefsAndClick(add, ctx);
    return;
  }
  if (op.op === UpdateScreenNodeOpSchema.shape.op.value) {
    const upd = op as z.infer<typeof UpdateScreenNodeOpSchema>;
    if (!hasDefinedKey(upd.rect) && !hasDefinedKey(upd.patch)) {
      addIssue(ctx, 'update_node에는 rect 또는 patch 중 하나 이상 필요합니다.');
    }
    return;
  }
  if (op.op === SetClickActionOpSchema.shape.op.value) {
    const clk = op as z.infer<typeof SetClickActionOpSchema>;
    if (
      clk.action === ScreenClickAction.enum.navigate &&
      clk.target === undefined
    ) {
      addIssue(ctx, 'navigate 클릭 동작에는 target이 필요합니다.');
    }
    if (
      clk.action !== ScreenClickAction.enum.navigate &&
      clk.target !== undefined
    ) {
      addIssue(ctx, 'target은 action=navigate일 때만 지정할 수 있습니다.');
    }
  }
}

/** 화면 설계 캔버스 도형 · 프레임 · 텍스트 · 클릭 전환 편집 연산(W14-08) */
export const ScreenCanvasEditOp =
  ScreenCanvasEditOpBase.superRefine(refineScreenCanvasOp);
