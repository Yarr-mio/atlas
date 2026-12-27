import { HttpStatus } from '@nestjs/common';
import {
  DocShare,
  roundScreenValue,
  type ScreenClick,
} from '@polaris/doc-model';
import {
  ErrorCode,
  SCREEN_STROKE_TYPES,
  type ScreenCanvasEditOp,
  ScreenClickAction,
  ScreenNodeType,
} from '@polaris/schema';
import type * as Y from 'yjs';
import { AppError } from '@/common/errors/app-error.ts';
import { assertFound } from '@/modules/planning-proposal/planning-ops-common.ts';

const MIN_STROKE_POINTS = 2;
const [DELETED_KEY, HEIGHT_KEY, PARENT_KEY, POINTS_KEY, TYPE_KEY, WIDTH_KEY] = [
  'deleted',
  'height',
  'parent',
  'points',
  'type',
  'width',
] as const;

export interface PendingCanvasClick {
  readonly nodeId: string;
  readonly action: ScreenClickAction;
  readonly target?: string;
  readonly targetRef?: string;
}

export interface ScreenCanvasBatchContext {
  readonly refMap: Map<string, string>;
  readonly pendingClicks: PendingCanvasClick[];
}

export const createCanvasBatchContext = (): ScreenCanvasBatchContext => ({
  refMap: new Map(),
  pendingClicks: [],
});

export const canvasBadRequest = (message: string) =>
  new AppError(
    ErrorCode.DocumentValidationFailed,
    HttpStatus.BAD_REQUEST,
    message,
  );

export function runCanvasValidation(
  fn: () => boolean,
  notFoundMessage: string,
): void {
  let ok: boolean;
  try {
    ok = fn();
  } catch (error) {
    throw canvasBadRequest(
      error instanceof Error
        ? error.message
        : '캔버스 노드 값이 맞지 않습니다.',
    );
  }
  assertFound(ok, notFoundMessage);
}

export function getLiveScreenItem(
  doc: Y.Doc,
  id: string,
): Y.Map<unknown> | undefined {
  const item = doc.getMap<Y.Map<unknown>>(DocShare.Items).get(id);
  if (!item || item.get(DELETED_KEY) === true) {
    return undefined;
  }
  return ScreenNodeType.safeParse(item.get(TYPE_KEY)).success
    ? item
    : undefined;
}

export function assertTopLevelFrame(doc: Y.Doc, frameId: string): void {
  const item = getLiveScreenItem(doc, frameId);
  const isTopFrame =
    item !== undefined &&
    item.get(TYPE_KEY) === ScreenNodeType.enum.frame &&
    (item.get(PARENT_KEY) === null || item.get(PARENT_KEY) === undefined);
  assertFound(
    isTopFrame,
    `최상위 프레임만 시작 화면으로 지정할 수 있습니다(${frameId}).`,
  );
}

function parsePoints(raw: unknown): { x: number; y: number }[] {
  if (typeof raw !== 'string') {
    return [];
  }
  return raw.split(' ').flatMap((pair) => {
    const [x, y] = pair.split(',').map(Number);
    return x !== undefined &&
      y !== undefined &&
      Number.isFinite(x) &&
      Number.isFinite(y)
      ? [{ x, y }]
      : [];
  });
}

function scaleRatio(next: number, prev: number): number {
  return prev === 0 ? 1 : next / prev;
}

/** 선 · 화살표 · 자유선의 rect 크기가 바뀔 때 points를 비례 조정한다(#38) */
export function scaledStrokePoints(
  item: Y.Map<unknown>,
  rect: { width?: number; height?: number },
): { x: number; y: number }[] | undefined {
  const type = ScreenNodeType.safeParse(item.get(TYPE_KEY));
  if (!type.success || !SCREEN_STROKE_TYPES.has(type.data)) {
    return undefined;
  }
  if (rect.width === undefined && rect.height === undefined) {
    return undefined;
  }
  const oldW = Number(item.get(WIDTH_KEY) ?? 0);
  const oldH = Number(item.get(HEIGHT_KEY) ?? 0);
  const sx = scaleRatio(rect.width ?? oldW, oldW);
  const sy = scaleRatio(rect.height ?? oldH, oldH);
  const pts = parsePoints(item.get(POINTS_KEY));
  return pts.length >= MIN_STROKE_POINTS
    ? pts.map((p) => ({
        x: roundScreenValue(p.x * sx),
        y: roundScreenValue(p.y * sy),
      }))
    : undefined;
}

export function resolveCanvasParent(
  op: Extract<ScreenCanvasEditOp, { op: 'add_node' }>,
  ctx: ScreenCanvasBatchContext,
): string | null {
  if (op.parent !== undefined && op.parentRef !== undefined) {
    throw canvasBadRequest('parent와 parentRef는 함께 지정할 수 없습니다.');
  }
  if (op.parentRef !== undefined) {
    const mapped = ctx.refMap.get(op.parentRef);
    assertFound(mapped, `parentRef를 찾을 수 없습니다(${op.parentRef}).`);
    return mapped;
  }
  return op.parent ?? null;
}

export function toScreenClick(
  action: ScreenClickAction,
  target: string | undefined,
): ScreenClick {
  if (action === ScreenClickAction.enum.navigate) {
    assertFound(target, 'navigate 동작에는 이동 대상 프레임이 필요합니다.');
    return { action, target };
  }
  return { action };
}
