import { z } from 'zod';
import { DocItem, DocumentContent } from './document.ts';

/** 사용자 흐름 항목 종류(저장 노트 "문서 타입별 데이터 위치": 흐름 · 단계 · 엣지 · 텍스트 + 메모) */
export const FlowItemType = z.enum([
  'flow',
  'flow_step',
  'flow_edge',
  'flow_text',
  'flow_memo',
]);
export type FlowItemType = z.infer<typeof FlowItemType>;

/**
 * 단계 유형(FL-3): 도구 모음 도형 + `도형 더보기`(타원 · 입출력 · 문서 · 데이터베이스 · 수동 입력)
 */
export const FlowStepType = z.enum([
  'screen',
  'action',
  'decision',
  'start',
  'end',
  'process',
  'ellipse',
  'io',
  'document',
  'database',
  'manual_input',
]);
export type FlowStepType = z.infer<typeof FlowStepType>;

/** 연결선 경로(FL-9). 기본은 자동 직각 */
export const FlowEdgeRoute = z.enum([
  'orthogonal',
  'horizontal',
  'vertical',
  'smooth',
]);
export type FlowEdgeRoute = z.infer<typeof FlowEdgeRoute>;
export const DEFAULT_FLOW_EDGE_ROUTE: FlowEdgeRoute = 'orthogonal';

/** 단계 글꼴 8종(FL+3) */
export const FlowFont = z.enum([
  'system',
  'gowun_dodum',
  'gowun_batang',
  'bm_jua',
  'gaegu',
  'inter',
  'playfair_display',
  'ibm_plex_mono',
]);
export type FlowFont = z.infer<typeof FlowFont>;

export const FlowTextAlign = z.enum(['left', 'center', 'right']);
export type FlowTextAlign = z.infer<typeof FlowTextAlign>;

export const FlowStrokeStyle = z.enum(['solid', 'dashed', 'dotted']);
export type FlowStrokeStyle = z.infer<typeof FlowStrokeStyle>;

const FONT_WEIGHT_MIN = 100;
const FONT_WEIGHT_MAX = 900;
const FONT_WEIGHT_STEP = 100;

/** 사용자가 고른 색(#RRGGBB). 테마 밖 색이라 문서 데이터로 둔다 */
export const FlowColor = z.string().regex(/^#[0-9a-fA-F]{6}$/);

const Size = z.number().positive().finite();
const Coordinate = z.number().finite();

/**
 * 단계 디자인 속성(FL-8 접힌 절, W05-03 패널이 쓴다). 칸마다 따로라 동시 편집이 합쳐진다. 없으면 기본 모양
 */
export const FlowStepDesign = z.object({
  font: FlowFont.optional(),
  fontWeight: z
    .number()
    .int()
    .min(FONT_WEIGHT_MIN)
    .max(FONT_WEIGHT_MAX)
    .multipleOf(FONT_WEIGHT_STEP)
    .optional(),
  fontSize: Size.optional(),
  lineHeight: Size.optional(),
  letterSpacing: z.number().finite().optional(),
  textColor: FlowColor.optional(),
  textAlign: FlowTextAlign.optional(),
  fill: FlowColor.optional(),
  opacity: z.number().min(0).max(1).optional(),
  cornerRadius: z.number().min(0).finite().optional(),
  strokeColor: FlowColor.optional(),
  strokeWidth: z.number().min(0).finite().optional(),
  strokeStyle: FlowStrokeStyle.optional(),
});
export type FlowStepDesign = z.infer<typeof FlowStepDesign>;
export type FlowStepDesignKey = keyof FlowStepDesign;
export const FLOW_STEP_DESIGN_KEYS = FlowStepDesign.keyof().options;

/** 흐름(FL-1 · FL-2). 문서 안 흐름 순서(pos)가 A · B … 글자다 */
export const FlowItem = DocItem.extend({
  type: z.literal(FlowItemType.enum.flow),
  title: z.string(),
  purpose: z.string().optional(),
  role: z.string().optional(),
  startCondition: z.string().optional(),
});

const Placed = {
  flow: z.uuid(),
  x: Coordinate,
  y: Coordinate,
};

/** 단계: anchor로 투영한다(이름 = title). 화면 · 요소 연결(W08)은 link로 둔다 */
export const FlowStepItem = DocItem.extend({
  type: z.literal(FlowItemType.enum.flow_step),
  ...Placed,
  stepType: FlowStepType,
  title: z.string(),
  width: Size,
  height: Size,
  ...FlowStepDesign.shape,
});

/**
 * 연결선: 문서 안 연결이라 link로 투영하지 않는다. 끝 단계가 지워지면 함께 지운다.
 * 꺾임(bendX · bendY)은 직각 선의 가운데 꺾이는 자리를 기본 자리에서 옮긴 거리(캔버스 px, FL-9)
 */
export const FlowEdgeItem = DocItem.extend({
  type: z.literal(FlowItemType.enum.flow_edge),
  flow: z.uuid(),
  from: z.uuid(),
  to: z.uuid(),
  title: z.string(),
  route: FlowEdgeRoute.optional(),
  bendX: Coordinate.optional(),
  bendY: Coordinate.optional(),
}).refine((edge) => edge.from !== edge.to, {
  message: '연결선의 출발과 도착은 다른 단계여야 한다',
});

/** 캔버스 텍스트(FL-5) */
export const FlowTextItem = DocItem.extend({
  type: z.literal(FlowItemType.enum.flow_text),
  ...Placed,
  text: z.string(),
});

/** 메모(FL-3). 크기가 있는 쪽지 */
export const FlowMemoItem = DocItem.extend({
  type: z.literal(FlowItemType.enum.flow_memo),
  ...Placed,
  text: z.string(),
  width: Size,
  height: Size,
});

export const FlowDocumentItem = z.discriminatedUnion('type', [
  FlowItem,
  FlowStepItem,
  FlowEdgeItem,
  FlowTextItem,
  FlowMemoItem,
]);
export type FlowDocumentItem = z.infer<typeof FlowDocumentItem>;

/** 사용자 흐름 문서 JSON. 저장 때 이것으로 검증한다(S-6). 한도는 문서 크기(명세 14절 LB-4)뿐이다 */
export const FlowDocumentContent = DocumentContent.extend({
  items: z.record(z.uuid(), FlowDocumentItem),
});
