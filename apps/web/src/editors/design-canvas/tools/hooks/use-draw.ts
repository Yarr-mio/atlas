import {
  addScreenNode,
  type AddScreenNodeInput,
  type ScreenNodeView,
  type ScreenPoint,
  type ScreenRect,
} from '@polaris/doc-model';
import { ScreenNodeType } from '@polaris/schema';
import { useCallback } from 'react';
import type * as Y from 'yjs';
import {
  clickShape,
  type DrawnStroke,
  freehandStroke,
  lineStroke,
  rectBetween,
} from '@/editors/design-canvas/tools/lib/draw-geometry';
import {
  DesignTool,
  DRAW_NODE_TYPE,
  type DrawTool,
} from '@/editors/design-canvas/tools/lib/design-tools';
import { frameAt, inParent } from '@/editors/design-canvas/tools/lib/placement';
import { asUndoStep, type UndoOrigin } from '@/shared/undo';

/** 끌기 · 누르기 한 번(캔버스 좌표). end가 없으면 누르기, path는 자유선이 지난 점 */
export interface DrawGesture {
  readonly start: ScreenPoint;
  readonly end: ScreenPoint | null;
  readonly path: readonly ScreenPoint[];
}

export interface DrawInput {
  doc: Y.Doc;
  undoOrigin: UndoOrigin;
  nodes: readonly ScreenNodeView[];
  /** 만든 노드를 고르고 선택 도구로 돌아간다 */
  created: (id: string) => void;
}

function strokeOf(tool: DrawTool, gesture: DrawGesture): DrawnStroke | null {
  if (tool === DesignTool.Freehand) {
    return freehandStroke(gesture.path);
  }
  return lineStroke(gesture.start, gesture.end);
}

const isShape = (tool: DrawTool) =>
  tool === DesignTool.Rectangle ||
  tool === DesignTool.Ellipse ||
  tool === DesignTool.Diamond;

/**
 * 그리기(CV-1 · CV-2): 도형은 끈 크기(누르면 기본 크기), 직선 · 화살표는 두 점, 자유선은 지난 경로.
 * 누른 자리의 가장 안쪽 프레임 자식이 되고(밖이면 최상위) 그린 것 하나가 ⌘Z 한 번이다
 */
export function useDraw({ doc, undoOrigin, nodes, created }: DrawInput) {
  const add = useCallback(
    (
      type: ScreenNodeType,
      at: ScreenPoint,
      rect: ScreenRect,
      extra: Partial<
        Pick<AddScreenNodeInput, 'points' | 'name' | 'text' | 'asset'>
      > = {},
    ) => {
      const spot = frameAt(nodes, at);
      const id = asUndoStep(undoOrigin, () =>
        addScreenNode(
          doc,
          { type, parent: spot.parent, rect: inParent(rect, spot), ...extra },
          undoOrigin,
        ),
      );
      if (id !== null) {
        created(id);
      }
      return id;
    },
    [doc, undoOrigin, nodes, created],
  );

  const draw = useCallback(
    (tool: DrawTool, gesture: DrawGesture) => {
      const type = DRAW_NODE_TYPE[tool];
      if (isShape(tool)) {
        const { start, end } = gesture;
        add(type, start, end ? rectBetween(start, end) : clickShape(start));
        return;
      }
      const stroke = strokeOf(tool, gesture);
      if (stroke) {
        add(type, gesture.start, stroke.rect, { points: stroke.points });
      }
    },
    [add],
  );

  return { add, draw };
}
