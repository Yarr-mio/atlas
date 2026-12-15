import {
  addScreenNode,
  type AddScreenNodeInput,
  type ScreenNodeView,
  selectScreenNodes,
} from '@polaris/doc-model';
import { expect, vi } from 'vitest';
import type { Locator } from 'vitest/browser';
import type * as Y from 'yjs';
import { waitForNode } from '@/editors/design-canvas/testing/canvas-pointer';
import { renderCollabDesignCanvas } from '@/editors/design-canvas/testing/collab-design-canvas-page';

/** 화면 F 안 사각형 A · 타원 B, 캔버스 위 메모 M · 화살표 L */
export const RECT_A = { x: 40, y: 40, width: 100, height: 60 };
export const RECT_B = { x: 200, y: 40, width: 100, height: 60 };
export const MEMO = { x: 500, y: 40, width: 120, height: 80 };
export const ARROW = { x: 500, y: 200, width: 120, height: 60 };
/** 배율 반올림 오차(캔버스 px) */
export const TOLERANCE = 2;

function add(doc: Y.Doc, input: AddScreenNodeInput): string {
  const id = addScreenNode(doc, input);
  if (id === null) {
    throw new Error(`${input.type} 노드를 만들지 못했다`);
  }
  return id;
}

export function seedSelection(doc: Y.Doc) {
  const frame = add(doc, {
    type: 'frame',
    parent: null,
    rect: { x: 0, y: 0, width: 390, height: 600 },
    name: '공고 목록',
  });
  const a = add(doc, {
    type: 'rectangle',
    parent: frame,
    rect: RECT_A,
    name: 'A',
  });
  const b = add(doc, {
    type: 'ellipse',
    parent: frame,
    rect: RECT_B,
    name: 'B',
  });
  const memo = add(doc, {
    type: 'rectangle',
    parent: null,
    rect: MEMO,
    name: 'M',
  });
  const arrow = add(doc, {
    type: 'arrow',
    parent: null,
    rect: ARROW,
    name: 'L',
    points: [
      { x: 0, y: 0 },
      { x: ARROW.width, y: ARROW.height },
    ],
  });
  return { frame, a, b, memo, arrow };
}

export async function openSelection(labels: readonly string[] = ['a']) {
  const { screen, docs, seeded } = await renderCollabDesignCanvas(
    seedSelection,
    labels,
  );
  const scope = screen.getByTestId(labels[0]!);
  await waitForNode(scope.element(), seeded.frame);
  return { screen, docs, doc: docs[0]!, seeded, scope };
}

export const viewOf = (doc: Y.Doc, id: string): ScreenNodeView =>
  selectScreenNodes(doc).find((node) => node.id === id)!;

/** 캔버스(React Flow 바탕) 요소 */
export const canvasOf = (scope: Locator): HTMLElement =>
  scope.element().querySelector<HTMLElement>('.react-flow')!;

/** 노드 이름(레이어 열 행 이름) */
export const NAMES = ['공고 목록', 'A', 'B', 'M', 'L'] as const;

/**
 * 고른 것을 레이어 열 행(aria-selected)으로 본다. 캔버스는 화면 밖 노드를 그리지 않아(오른쪽 패널이 열리면 화면이 옮겨짐)
 * 레이어 열이 모든 노드의 선택을 보여 준다
 */
export async function expectSelected(scope: Locator, names: readonly string[]) {
  const tree = scope.getByRole('tree');
  await vi.waitFor(() => {
    for (const name of NAMES) {
      expect(
        tree
          .getByRole('treeitem', { name, exact: true })
          .element()
          .getAttribute('aria-selected'),
        name,
      ).toBe(String(names.includes(name)));
    }
  });
}

const POINTER_DOWN = 'pointerdown';

/** 화면 점 아래 요소에 포인터 이벤트를 보낸다(끄는 중 상태를 보려고 단계를 나눌 때). 누르기는 그 요소, 나머지는 창으로 */
export function pointerAt(type: string, at: { x: number; y: number }) {
  const init = { bubbles: true, clientX: at.x, clientY: at.y, button: 0 };
  const target =
    type === POINTER_DOWN ? document.elementFromPoint(at.x, at.y)! : window;
  target.dispatchEvent(new PointerEvent(type, init));
}
