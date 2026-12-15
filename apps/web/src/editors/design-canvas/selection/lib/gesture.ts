import {
  type Gesture,
  type GestureContext,
  type GestureFinish,
  GestureKind,
  type GestureStart,
  type PointerAt,
  type PressTarget,
  PressKind,
} from '@/editors/design-canvas/selection/lib/gesture-types';
import {
  topSelected,
  unionBox,
} from '@/editors/design-canvas/selection/lib/geometry';
import {
  isScreenBackground,
  pickOf,
  toggled,
} from '@/editors/design-canvas/selection/lib/pick';
import {
  applyPreview,
  NO_PREVIEW,
  type Preview,
} from '@/editors/design-canvas/selection/lib/preview';
import { reparentsAfterMove } from '@/editors/design-canvas/selection/lib/reparent';
import type { Guide } from '@/editors/design-canvas/selection/lib/snap';

function startMarquee(
  start: PointerAt,
  scope: string | null,
  ctx: GestureContext,
): GestureStart {
  /** 화면 프레임 배경에서 시작한 범위는 그 프레임 자식을 고르고, 누르기만 하면 그 프레임을 고른다 */
  const base = start.shift ? ctx.selected : new Set<string>();
  return {
    gesture: {
      kind: GestureKind.Marquee,
      start,
      scope,
      clickPicks: scope,
      base,
      additive: start.shift,
      range: null,
      picked: [],
    },
    ...(start.shift ? {} : { selection: base }),
  };
}

/** 고른 채 누른 노드: 끌면 고른 것을 함께 옮기고, 움직이지 않고 놓으면 clickSelection을 고른다 */
function press(
  start: PointerAt,
  hit: string,
  ctx: GestureContext,
  {
    selected,
    clickSelection,
  }: {
    selected: ReadonlySet<string>;
    clickSelection: ReadonlySet<string> | null;
  },
): Gesture {
  return {
    kind: GestureKind.Press,
    start,
    hit,
    clickSelection,
    moving: topSelected(ctx.nodes, selected),
  };
}

/**
 * 노드 누르기: 안 고른 것을 누르면 바로 고른다(Shift면 더한다). 이미 고른 것은 그대로 두어 함께 끌 수 있고,
 * 움직이지 않고 놓을 때만 그것 하나로 좁힌다(Shift면 뺀다, 피그마와 같음)
 */
function startPress(
  start: PointerAt,
  hit: string,
  ctx: GestureContext,
): GestureStart {
  if (ctx.selected.has(hit)) {
    const clickSelection = start.shift
      ? toggled(ctx.selected, [hit])
      : ctx.selected.size > 1
        ? new Set([hit])
        : null;
    return {
      gesture: press(start, hit, ctx, {
        selected: ctx.selected,
        clickSelection,
      }),
    };
  }
  const selection = start.shift ? toggled(ctx.selected, [hit]) : new Set([hit]);
  return {
    gesture: press(start, hit, ctx, {
      selected: selection,
      clickSelection: null,
    }),
    selection,
  };
}

function startEdit(
  start: PointerAt,
  target: PressTarget,
  ctx: GestureContext,
): GestureStart {
  const resizing = topSelected(ctx.nodes, ctx.selected);
  if (target.kind === PressKind.End && resizing.length === 1) {
    return {
      gesture: {
        kind: GestureKind.End,
        start,
        end: target.end,
        line: resizing[0]!,
        preview: NO_PREVIEW,
      },
    };
  }
  const from = unionBox(
    resizing.flatMap((node) => ctx.boxes.get(node.id) ?? []),
  );
  return from && target.kind === PressKind.Handle
    ? {
        gesture: {
          kind: GestureKind.Resize,
          start,
          handle: target.handle,
          from,
          resizing,
          preview: NO_PREVIEW,
        },
      }
    : { gesture: null };
}

/**
 * 누르기(CV-10 · 12 · 13): 손잡이면 크기 · 끝점, 노드면 고르고(Shift 더하기 · 빼기, 그룹 안은 그룹) 옮길 준비,
 * 빈 곳이면 범위 선택. 자식 있는 화면 프레임의 빈 배경은 빈 곳이고 그 프레임 자식을 범위로 고른다
 */
export function startGesture(
  target: PressTarget,
  start: PointerAt,
  ctx: GestureContext,
): GestureStart {
  if (target.kind === PressKind.Handle || target.kind === PressKind.End) {
    return startEdit(start, target, ctx);
  }
  if (target.kind === PressKind.Empty) {
    return startMarquee(start, null, ctx);
  }
  const node = ctx.byId.get(target.id);
  if (!node) {
    return startMarquee(start, null, ctx);
  }
  if (!target.label && isScreenBackground(ctx.nodes, node)) {
    return startMarquee(start, node.id, ctx);
  }
  return startPress(
    start,
    pickOf(ctx.byId, node.id, { deep: start.meta, selected: ctx.selected }),
    ctx,
  );
}

/** 놓기: 누르기만 했으면 선택만, 끌었으면 문서에 쓸 칸(옮기기는 부모 바꾸기 포함), 범위면 고른 것 */
export function finishGesture(
  gesture: Gesture,
  ctx: GestureContext,
): GestureFinish {
  switch (gesture.kind) {
    case GestureKind.Press:
      return gesture.clickSelection
        ? { selection: gesture.clickSelection }
        : {};
    case GestureKind.Move:
      return {
        commit: {
          preview: gesture.preview,
          reparents: reparentsAfterMove(
            applyPreview(ctx.nodes, gesture.preview),
            gesture.moving.map((node) => node.id),
            gesture.at.canvas,
          ),
        },
      };
    case GestureKind.Marquee:
      return { selection: marqueeSelection(gesture) };
    case GestureKind.Resize:
    case GestureKind.End:
      return { commit: { preview: gesture.preview, reparents: [] } };
  }
}

type Marqueeing = Extract<Gesture, { kind: typeof GestureKind.Marquee }>;

/** 범위로 고른 것. 움직이지 않은 화면 프레임 배경 누르기는 그 프레임 */
function marqueeSelection(gesture: Marqueeing): Set<string> {
  const picked =
    gesture.range === null && gesture.clickPicks !== null
      ? [gesture.clickPicks]
      : gesture.picked;
  return gesture.additive ? toggled(gesture.base, picked) : new Set(picked);
}

/** 끄는 중 붙은 정렬 가이드(CV-12) */
export function guidesOf(gesture: Gesture | null): readonly Guide[] {
  return (gesture && 'guides' in gesture && gesture.guides) || [];
}

/** Option/Alt를 누른 채 옮기는 중인지(CV-12 복제하며 끌기): 원본 대신 복사본 미리보기가 움직인다 */
export const duplicatingOf = (gesture: Gesture | null): boolean =>
  gesture?.kind === GestureKind.Move && gesture.at.alt;

/** 끄는 중 이 화면에 덮을 칸 */
export function previewOf(gesture: Gesture | null): Preview {
  return gesture && 'preview' in gesture ? gesture.preview : NO_PREVIEW;
}
