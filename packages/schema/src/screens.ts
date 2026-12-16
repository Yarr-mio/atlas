import { z } from 'zod';
import { DocItem, DocumentContent } from './document.ts';
import { FlowStepDesign } from './flow.ts';
import { ProjectParam } from './project.ts';
import { ImageRegionFields, ScreenSpecItem } from './screen-spec.ts';

/**
 * 화면 설계 레이어 노드 종류(CV-1 도구 모음과 같다). 프레임 · 그룹은 자식을 담고,
 * 직선 · 화살표 · 자유선도 연결선이 아닌 노드다
 */
export const ScreenNodeType = z.enum([
  'frame',
  'group',
  'rectangle',
  'ellipse',
  'diamond',
  'line',
  'arrow',
  'freehand',
  'text',
  'image',
]);
export type ScreenNodeType = z.infer<typeof ScreenNodeType>;

/** 자식을 담을 수 있는 종류. 프레임은 자식을 자기 영역으로 자르고 그룹은 묶기만 한다 */
export const SCREEN_CONTAINER_TYPES: ReadonlySet<ScreenNodeType> = new Set([
  ScreenNodeType.enum.frame,
  ScreenNodeType.enum.group,
]);

/** 점 목록으로 그리는 종류 */
export const SCREEN_STROKE_TYPES: ReadonlySet<ScreenNodeType> = new Set([
  ScreenNodeType.enum.line,
  ScreenNodeType.enum.arrow,
  ScreenNodeType.enum.freehand,
]);

/**
 * 디자인 속성(CV-30): 사용자 흐름 단계(FL-8)와 같은 칸 + 이미지 분류. 칸마다 따로라 동시 편집이 합쳐진다.
 * 없으면 종류별 기본 모양
 */
export const ScreenNodeDesign = FlowStepDesign.extend({
  imageCategory: z.string().optional(),
});
export type ScreenNodeDesign = z.infer<typeof ScreenNodeDesign>;
export type ScreenNodeDesignKey = keyof ScreenNodeDesign;
export const SCREEN_NODE_DESIGN_KEYS = ScreenNodeDesign.keyof().options;

const NUMBER = String.raw`-?\d+(?:\.\d+)?`;
const POINT = `${NUMBER},${NUMBER}`;

/** 선 점 목록: 노드 왼쪽 위 기준 "x,y x,y …"(SVG polyline 형식), 두 점 이상 */
export const ScreenPoints = z
  .string()
  .regex(new RegExp(`^${POINT}(?: ${POINT})+$`));

/** 클릭 동작(CV-32): 동작 없음 · 특정 프레임으로 이동 · 뒤로 가기. 프레임 안 요소만 가진다 */
export const ScreenClickAction = z.enum(['none', 'navigate', 'back']);
export type ScreenClickAction = z.infer<typeof ScreenClickAction>;

/** 저장하는 클릭 동작. 동작 없음은 칸을 비운다 */
const StoredClickAction = ScreenClickAction.exclude([
  ScreenClickAction.enum.none,
]);

const Coordinate = z.number().finite();
const Extent = z.number().min(0).finite();

/**
 * 모든 노드 공통 칸. parent가 null이면 최상위, 위치(x · y)는 부모 왼쪽 위 기준(최상위는 캔버스 기준).
 * 형제 순서는 공통 pos 순 = 그리는 순서(뒤 → 앞)
 */
const Node = {
  name: z.string(),
  parent: z.uuid().nullable(),
  x: Coordinate,
  y: Coordinate,
  width: Extent,
  height: Extent,
  ...ScreenNodeDesign.shape,
  clickAction: StoredClickAction.optional(),
  /** 이동할 최상위 프레임 id. 지워졌으면 동작 없음으로 본다 */
  clickTarget: z.uuid().optional(),
};

/** 프레임만: 화면 ID · 화면 경로 · 시작 화면(CV-31). 시작 화면이 여럿이면 레이어 순서 첫 프레임만 시작이다 */
export const ScreenFrameItem = DocItem.extend({
  type: z.literal(ScreenNodeType.enum.frame),
  ...Node,
  screenId: z.string().optional(),
  screenPath: z.string().optional(),
  start: z.boolean().optional(),
});

export const ScreenGroupItem = DocItem.extend({
  type: z.literal(ScreenNodeType.enum.group),
  ...Node,
});

export const ScreenShapeItem = DocItem.extend({
  type: z.enum([
    ScreenNodeType.enum.rectangle,
    ScreenNodeType.enum.ellipse,
    ScreenNodeType.enum.diamond,
  ]),
  ...Node,
});

export const ScreenStrokeItem = DocItem.extend({
  type: z.enum([
    ScreenNodeType.enum.line,
    ScreenNodeType.enum.arrow,
    ScreenNodeType.enum.freehand,
  ]),
  ...Node,
  points: ScreenPoints,
});

export const ScreenTextItem = DocItem.extend({
  type: z.literal(ScreenNodeType.enum.text),
  ...Node,
  text: z.string(),
});

/** 이미지: 올린 파일(asset). 올리기 전 자리는 asset이 없다 */
export const ScreenImageItem = DocItem.extend({
  type: z.literal(ScreenNodeType.enum.image),
  ...Node,
  asset: z.uuid().optional(),
});

export const ScreenItem = z.discriminatedUnion('type', [
  ScreenFrameItem,
  ScreenGroupItem,
  ScreenShapeItem,
  ScreenStrokeItem,
  ScreenTextItem,
  ScreenImageItem,
]);
export type ScreenItem = z.infer<typeof ScreenItem>;

/** 디스크립션 항목 종류. 레이어 노드가 아니라 노드에 붙는다 */
export const SCREEN_DESCRIPTION_TYPE = 'description';

/**
 * 디스크립션(DS-1 · CV-31): 노드 하나에 붙는 제목 · 내용. 최상위 프레임에 붙으면 화면 디스크립션(핀 · 번호 없음),
 * 나머지 노드에 붙으면 요소 디스크립션이고 그 요소 위 번호 핀으로 보인다. 번호는 저장하지 않고 선택 함수가 매긴다
 */
export const ScreenDescriptionItem = DocItem.extend({
  type: z.literal(SCREEN_DESCRIPTION_TYPE),
  /** 붙은 노드 id. 노드를 지우면 디스크립션도 함께 지운다(DS-6) */
  target: z.uuid(),
  title: z.string(),
  body: z.string(),
  /** 이미지 노드에 붙었을 때 가리키는 이미지 일부(SP-5) */
  ...ImageRegionFields,
});
export type ScreenDescriptionItem = z.infer<typeof ScreenDescriptionItem>;

/** 화면 설계 문서 항목: 레이어 노드 · 디스크립션 · 연결 명세(10절) */
export const ScreenDocumentItem = z.discriminatedUnion('type', [
  ...ScreenItem.options,
  ScreenDescriptionItem,
  ...ScreenSpecItem.options,
]);

/**
 * 화면 설계 문서 JSON. 저장 때 이것으로 검증한다(S-6). 부모가 살아 있는 프레임 · 그룹인지, 디스크립션 대상이
 * 살아 있는지는 동시 편집으로 어긋날 수 있어 선택 함수가 고친다. 한도는 문서 크기(명세 14절 LB-4)뿐이다
 */
export const ScreenDocumentContent = DocumentContent.extend({
  items: z.record(z.uuid(), ScreenDocumentItem),
});

/** 화면 설계 클립보드 표시(CV-21). 다른 앱 글자와 가른다 */
export const SCREEN_CLIP_FORMAT = 'polaris.screen-nodes';
/** 한 번에 붙여 넣을 수 있는 노드 수 */
export const SCREEN_CLIP_MAX_NODES = 2000;

const ClipPoint = z.object({ x: Coordinate, y: Coordinate });
/** 선은 두 점 이상 */
const MIN_POINTS = 2;

/**
 * 클립보드 노드 하나. id · parent는 클립 안에서만 쓰는 이름이고, 부모가 앞에 온다(레이어 순서).
 * 최상위(parent null) 노드의 위치는 캔버스 기준, 나머지는 부모 기준. 시작 화면 · 핀 · 디스크립션 · 연결 · 개발 담당은 담지 않는다
 */
export const ScreenClipNode = z.object({
  id: z.string().min(1),
  parent: z.string().min(1).nullable(),
  type: ScreenNodeType,
  name: z.string(),
  x: Coordinate,
  y: Coordinate,
  width: Extent,
  height: Extent,
  design: ScreenNodeDesign,
  points: z.array(ClipPoint).min(MIN_POINTS).optional(),
  text: z.string().optional(),
  asset: z.uuid().optional(),
  screenId: z.string().optional(),
  screenPath: z.string().optional(),
  clickAction: StoredClickAction.optional(),
  clickTarget: z.string().optional(),
});
export type ScreenClipNode = z.infer<typeof ScreenClipNode>;

/** 복사 · 잘라내기로 클립보드에 쓰는 내용(JSON 글자) */
export const ScreenClip = z.object({
  format: z.literal(SCREEN_CLIP_FORMAT),
  /** 복사한 화면 설계의 팀 · 프로젝트. 붙일 프로젝트와 다르면 이미지 파일을 서버가 복사한다(W06 결정 9) */
  source: ProjectParam.optional(),
  nodes: z.array(ScreenClipNode).min(1).max(SCREEN_CLIP_MAX_NODES),
});
export type ScreenClip = z.infer<typeof ScreenClip>;
