import {
  SCREEN_STROKE_TYPES,
  ScreenNodeDesign,
  type ScreenNodeDesignKey,
  ScreenNodeType,
} from '@polaris/schema';
import type * as Y from 'yjs';
import { type CanvasRect, setCanvasRect } from './canvas.ts';
import { insertItem } from './commands.ts';
import { deleteDescriptionsOf } from './screens-description-commands.ts';
import {
  canContainScreenNodes,
  formatScreenPoints,
  liveScreenNode,
  ScreenKey,
  type ScreenPoint,
} from './screens-structure.ts';
import { screenDescendants, selectScreenNodes } from './screens-tree.ts';
import {
  itemsOf,
  ItemKey,
  type ItemFields,
  type ItemValue,
} from './structure.ts';

/** 종류 이름(레이어 열 · 패널 종류 칸) */
export const SCREEN_NODE_LABEL: Readonly<Record<ScreenNodeType, string>> = {
  frame: '프레임',
  group: '그룹',
  rectangle: '사각형',
  ellipse: '타원',
  diamond: '마름모',
  line: '직선',
  arrow: '화살표',
  freehand: '자유선',
  text: '텍스트',
  image: '이미지',
};

/** 노드 위치 · 크기(부모 기준, 캔버스 px) */
export interface ScreenRect {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

export interface AddScreenNodeInput {
  readonly type: ScreenNodeType;
  /** 살아 있는 프레임 · 그룹, null이면 최상위 */
  readonly parent: string | null;
  readonly rect: ScreenRect;
  /** 없으면 최상위 프레임은 "화면 N"(C10), 안쪽 프레임은 "프레임 N", 나머지는 빈 이름(이름 붙이지 않은 요소) */
  readonly name?: string;
  /** 직선 · 화살표 · 자유선. 없으면 상자 왼쪽 위 → 오른쪽 아래 */
  readonly points?: readonly ScreenPoint[];
  /** 텍스트 */
  readonly text?: string;
  /** 이미지 */
  readonly asset?: string;
  /** 프레임: 화면 ID · 경로(SB-7 화면 추가 창). 빈 글자는 쓰지 않는다 */
  readonly screenId?: string;
  readonly screenPath?: string;
}

const SIZE_KEYS: ReadonlySet<string> = new Set([ItemKey.Width, ItemKey.Height]);

/** 숫자가 아니거나 크기가 음수면 던진다 */
export function assertScreenRect(rect: Partial<ScreenRect>): void {
  const bad = Object.entries(rect).find(
    ([key, value]) =>
      !Number.isFinite(value) || (SIZE_KEYS.has(key) && value < 0),
  );
  if (bad) {
    throw new Error(`화면 설계 노드 ${bad[0]} 값이 맞지 않는다`);
  }
}

/** 새 최상위 프레임(화면) 처음 이름 "화면 N"(N = 최상위 프레임 수 + 1, C10) */
const NEW_SCREEN_NAME = '화면';
/** 새 안쪽 프레임 처음 이름 "프레임 N"(N = 안쪽 프레임 수 + 1, W06 결정 8) */
const NEW_INNER_FRAME_NAME = '프레임';

function nextFrameName(doc: Y.Doc, parent: string | null): string {
  const topLevel = parent === null;
  const frames = selectScreenNodes(doc).filter(
    (node) =>
      node.type === ScreenNodeType.enum.frame &&
      (node.parent === null) === topLevel,
  );
  const prefix = topLevel ? NEW_SCREEN_NAME : NEW_INNER_FRAME_NAME;
  return `${prefix} ${frames.length + 1}`;
}

function typeFields(input: AddScreenNodeInput): ItemFields {
  const { type, rect } = input;
  if (SCREEN_STROKE_TYPES.has(type)) {
    const points = input.points ?? [
      { x: 0, y: 0 },
      { x: rect.width, y: rect.height },
    ];
    return { [ScreenKey.Points]: formatScreenPoints(points) };
  }
  if (type === ScreenNodeType.enum.text) {
    return { [ScreenKey.Text]: input.text ?? '' };
  }
  if (type === ScreenNodeType.enum.image && input.asset !== undefined) {
    return { [ScreenKey.Asset]: input.asset };
  }
  if (type === ScreenNodeType.enum.frame) {
    return {
      ...(input.screenId ? { [ScreenKey.ScreenId]: input.screenId } : {}),
      ...(input.screenPath ? { [ScreenKey.ScreenPath]: input.screenPath } : {}),
    };
  }
  return {};
}

/**
 * 노드를 부모의 맨 앞(형제 중 가장 위에 그림)에 만든다. 새 프레임을 최상위로 만들면 레이어 맨 위 최상위 항목이 된다(CV-2).
 * 부모가 살아 있는 프레임 · 그룹이 아니면 null. 한 트랜잭션이라 ⌘Z 한 번에 사라진다
 */
export function addScreenNode(
  doc: Y.Doc,
  input: AddScreenNodeInput,
  origin?: unknown,
): string | null {
  assertScreenRect(input.rect);
  if (!canContainScreenNodes(doc, input.parent)) {
    return null;
  }
  const id = crypto.randomUUID();
  const name =
    input.name ??
    (input.type === ScreenNodeType.enum.frame
      ? nextFrameName(doc, input.parent)
      : '');
  doc.transact(() => {
    insertItem(doc, {
      id,
      fields: {
        [ScreenKey.Type]: input.type,
        [ScreenKey.Name]: name,
        [ScreenKey.Parent]: input.parent,
        ...typeFields(input),
      },
    });
    setCanvasRect(doc, id, input.rect);
  }, origin);
  return id;
}

/**
 * 노드와 모든 하위를 지운다(소프트 삭제). 그 노드들에 붙은 디스크립션 · 핀도 함께 지운다(DS-6).
 * 한 트랜잭션이라 ⌘Z 한 번에 함께 돌아온다. 지운 노드 수
 */
export function deleteScreenNodes(
  doc: Y.Doc,
  ids: readonly string[],
  origin?: unknown,
): number {
  const nodes = selectScreenNodes(doc);
  const targets = new Set<string>();
  for (const id of ids) {
    if (liveScreenNode(doc, id)) {
      targets.add(id);
      screenDescendants(nodes, id).forEach((child) => targets.add(child));
    }
  }
  doc.transact(() => {
    for (const id of targets) {
      itemsOf(doc).get(id)?.set(ItemKey.Deleted, true);
    }
    deleteDescriptionsOf(doc, targets);
  }, origin);
  return targets.size;
}

/** 위치(부모 기준) · 크기를 넘긴 칸만 바꾼다. 없는 노드면 false, 크기가 음수 · 숫자가 아니면 던진다 */
export function setScreenNodeRect(
  doc: Y.Doc,
  id: string,
  rect: Partial<ScreenRect>,
  origin?: unknown,
): boolean {
  assertScreenRect(rect);
  return liveScreenNode(doc, id) !== undefined
    ? setCanvasRect(doc, id, rect satisfies Partial<CanvasRect>, origin)
    : false;
}

/** 속성 바꾸기 입력. 디자인 속성은 null이면 지워 기본 모양으로 돌린다 */
export type ScreenNodePatch = {
  readonly name?: string;
  readonly text?: string;
  readonly points?: readonly ScreenPoint[];
  readonly asset?: string;
  readonly screenId?: string;
  readonly screenPath?: string;
} & {
  readonly [K in ScreenNodeDesignKey]?: ScreenNodeDesign[K] | null;
};

const FRAME_ONLY: ReadonlySet<string> = new Set([
  ScreenKey.ScreenId,
  ScreenKey.ScreenPath,
]);

function allowed(type: ScreenNodeType, key: string): boolean {
  if (FRAME_ONLY.has(key)) {
    return type === ScreenNodeType.enum.frame;
  }
  if (key === ScreenKey.Points) {
    return SCREEN_STROKE_TYPES.has(type);
  }
  if (key === ScreenKey.Text) {
    return type === ScreenNodeType.enum.text;
  }
  if (key === ScreenKey.Asset) {
    return type === ScreenNodeType.enum.image;
  }
  return true;
}

type PatchValue = Exclude<ScreenNodePatch[keyof ScreenNodePatch], undefined>;

function patchEntries(patch: ScreenNodePatch): [string, PatchValue][] {
  return Object.entries(patch).flatMap(
    ([key, value]: [string, PatchValue | undefined]) =>
      value === undefined ? [] : [[key, value]],
  );
}

/** 점 목록은 저장 문자열로 */
function itemValue(value: Exclude<PatchValue, null>): ItemValue {
  return typeof value === 'object' ? formatScreenPoints(value) : value;
}

/**
 * 이름 · 내용 · 디자인 속성을 칸 단위로 바꾼다(CV-30 · CV-31). 넘긴 칸만 바꾼다.
 * 없는 노드면 false, 그 종류에 없는 칸이거나 모양에 맞지 않는 값이면 던진다
 */
export function updateScreenNode(
  doc: Y.Doc,
  id: string,
  patch: ScreenNodePatch,
  origin?: unknown,
): boolean {
  const item = liveScreenNode(doc, id);
  if (!item) {
    return false;
  }
  const type = ScreenNodeType.parse(item.get(ScreenKey.Type));
  const entries = patchEntries(patch);
  const wrong = entries.find(([key]) => !allowed(type, key));
  if (wrong) {
    throw new Error(`${type} 노드에는 ${wrong[0]} 칸이 없다`);
  }
  const design = Object.fromEntries(
    entries.filter(
      ([key, value]) => key in ScreenNodeDesign.shape && value !== null,
    ),
  );
  if (!ScreenNodeDesign.partial().safeParse(design).success) {
    throw new Error('화면 설계 디자인 속성 값이 맞지 않는다');
  }
  doc.transact(() => {
    for (const [key, value] of entries) {
      if (value === null) {
        item.delete(key);
      } else {
        item.set(key, itemValue(value));
      }
    }
  }, origin);
  return true;
}

/**
 * 시작 화면 지정 · 해제(CV-31). 문서에 하나라 다른 프레임의 시작 표시는 지운다. null이면 모두 해제.
 * 프레임이 아니면 false
 */
export function setStartScreen(
  doc: Y.Doc,
  frameId: string | null,
  origin?: unknown,
): boolean {
  const nodes = selectScreenNodes(doc);
  const frames = nodes.filter(
    (node) => node.type === ScreenNodeType.enum.frame,
  );
  if (frameId !== null && !frames.some((frame) => frame.id === frameId)) {
    return false;
  }
  doc.transact(() => {
    for (const frame of frames) {
      const item = itemsOf(doc).get(frame.id);
      if (frame.id === frameId) {
        item?.set(ScreenKey.Start, true);
      } else if (item?.get(ScreenKey.Start) !== undefined) {
        item.delete(ScreenKey.Start);
      }
    }
  }, origin);
  return true;
}
