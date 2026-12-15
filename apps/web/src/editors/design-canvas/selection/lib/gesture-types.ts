import type { ScreenNodeView, ScreenPoint } from '@polaris/doc-model';
import type { LineEnd } from '@/editors/design-canvas/selection/lib/endpoint';
import type { Box } from '@/editors/design-canvas/selection/lib/geometry';
import type { Preview } from '@/editors/design-canvas/selection/lib/preview';
import type { Reparent } from '@/editors/design-canvas/selection/lib/reparent';
import type { ResizeHandle } from '@/editors/design-canvas/selection/lib/resize';
import type { Guide } from '@/editors/design-canvas/selection/lib/snap';

/** 끌기 종류 */
export const GestureKind = {
  Press: 'press',
  Move: 'move',
  Marquee: 'marquee',
  Resize: 'resize',
  End: 'end',
} as const;

/** 누른 곳 종류 */
export const PressKind = {
  Handle: 'handle',
  End: 'end',
  Node: 'node',
  Empty: 'empty',
} as const;

/** 누른 채 이만큼(화면 px) 움직여야 끌기다 */
export const DRAG_DISTANCE = 3;

/** 포인터 한 순간(캔버스 · 화면 좌표와 보조 키) */
export interface PointerAt {
  readonly canvas: ScreenPoint;
  readonly client: ScreenPoint;
  readonly shift: boolean;
  readonly alt: boolean;
  /** ⌘ 또는 Ctrl: 가장 안쪽 레이어 바로 고르기(CV-11) */
  readonly meta: boolean;
  /** Ctrl: 누르는 동안 자동 맞춤 끄기(CV-12) */
  readonly ctrl: boolean;
}

/** 누른 곳: 크기 손잡이 · 선 끝점 · 노드(화면 이름표인지) · 빈 곳 */
export type PressTarget =
  | { readonly kind: typeof PressKind.Handle; readonly handle: ResizeHandle }
  | { readonly kind: typeof PressKind.End; readonly end: LineEnd }
  | {
      readonly kind: typeof PressKind.Node;
      readonly id: string;
      readonly label: boolean;
    }
  | { readonly kind: typeof PressKind.Empty };

/** 고르기 · 끌기에 필요한 지금 문서 상태 */
export interface GestureContext {
  readonly nodes: readonly ScreenNodeView[];
  readonly byId: ReadonlyMap<string, ScreenNodeView>;
  readonly boxes: ReadonlyMap<string, Box>;
  readonly selected: ReadonlySet<string>;
  /** 지금 배율(가이드에 붙는 화면 거리를 캔버스 거리로 바꾼다) */
  readonly zoom: number;
}

interface Base {
  readonly start: PointerAt;
}

/** 끌기 한 번의 상태 */
export type Gesture =
  | (Base & {
      readonly kind: typeof GestureKind.Press;
      readonly hit: string;
      /** 움직이지 않고 놓으면 고를 것(여럿 고른 채 하나 누르기 · Shift로 고른 것 빼기). 없으면 그대로 */
      readonly clickSelection: ReadonlySet<string> | null;
      readonly moving: readonly ScreenNodeView[];
    })
  | (Base & {
      readonly kind: typeof GestureKind.Move;
      /** 마지막 포인터. 놓은 곳의 프레임이 새 부모다 */
      readonly at: PointerAt;
      readonly moving: readonly ScreenNodeView[];
      readonly preview: Preview;
      /** 붙은 정렬 가이드(CV-12) */
      readonly guides?: readonly Guide[];
    })
  | (Base & {
      readonly kind: typeof GestureKind.Marquee;
      /** 화면 프레임 빈 배경에서 시작했으면 그 프레임. 움직이지 않고 놓으면 그 프레임을 고른다 */
      readonly clickPicks: string | null;
      readonly scope: string | null;
      readonly base: ReadonlySet<string>;
      readonly additive: boolean;
      readonly range: Box | null;
      readonly picked: readonly string[];
    })
  | (Base & {
      readonly kind: typeof GestureKind.Resize;
      readonly handle: ResizeHandle;
      readonly from: Box;
      readonly resizing: readonly ScreenNodeView[];
      readonly preview: Preview;
      readonly guides?: readonly Guide[];
    })
  | (Base & {
      readonly kind: typeof GestureKind.End;
      readonly end: LineEnd;
      readonly line: ScreenNodeView;
      readonly preview: Preview;
    });

/** 누르기의 결과: 시작한 끌기(없으면 끝)와 바로 바뀐 선택 */
export interface GestureStart {
  readonly gesture: Gesture | null;
  readonly selection?: ReadonlySet<string>;
}

/** 놓기의 결과: 바뀐 선택 · 문서에 쓸 칸 */
export interface GestureFinish {
  readonly selection?: ReadonlySet<string>;
  readonly commit?: {
    readonly preview: Preview;
    readonly reparents: readonly Reparent[];
  };
}
