import { expect, vi } from 'vitest';
import type { Locator } from 'vitest/browser';
import type * as Y from 'yjs';
import { waitForNode } from '@/editors/design-canvas/testing/canvas-pointer';
import { renderCollabDesignCanvas } from '@/editors/design-canvas/testing/collab-design-canvas-page';
import { addNode } from '@/editors/design-canvas/testing/add-node';

/** 화면 F 안 그룹 G(사각형 R1 · R2)와 따로 선 사각형 S */
export const GROUP = { x: 40, y: 40, width: 200, height: 120 };
export const SHAPE = { x: 60, y: 300, width: 100, height: 60 };
export const GROUP_NAMES = ['화면', 'G', 'R1', 'R2', 'S'] as const;

// 리뷰(2026-12-17): 같은 본문 add()를 testing/add-node의 addNode로 옮겼다

export function seedGroup(doc: Y.Doc) {
  const frame = addNode(doc, {
    type: 'frame',
    parent: null,
    rect: { x: 0, y: 0, width: 390, height: 600 },
    name: '화면',
  });
  const group = addNode(doc, {
    type: 'group',
    parent: frame,
    rect: GROUP,
    name: 'G',
  });
  const r1 = addNode(doc, {
    type: 'rectangle',
    parent: group,
    rect: { x: 0, y: 0, width: 80, height: 60 },
    name: 'R1',
  });
  const r2 = addNode(doc, {
    type: 'rectangle',
    parent: group,
    rect: { x: 100, y: 0, width: 80, height: 60 },
    name: 'R2',
  });
  const shape = addNode(doc, {
    type: 'rectangle',
    parent: frame,
    rect: SHAPE,
    name: 'S',
  });
  return { frame, group, r1, r2, shape };
}

export async function openGroup() {
  const { screen, docs, seeded } = await renderCollabDesignCanvas(seedGroup);
  const scope = screen.getByTestId('a');
  await waitForNode(scope.element(), seeded.frame);
  return { doc: docs[0]!, seeded, scope };
}

/** 고른 것을 레이어 열 행(aria-selected)으로 본다 */
export async function expectPicked(scope: Locator, names: readonly string[]) {
  const tree = scope.getByRole('tree');
  await vi.waitFor(() => {
    for (const name of GROUP_NAMES) {
      const row = tree.getByRole('treeitem', { name, exact: true });
      expect(row.element().getAttribute('aria-selected'), name).toBe(
        String(names.includes(name)),
      );
    }
  });
}

/** 화면에 보이는(굵기 1px 이상인) 가이드 선 수 */
export const guideCount = (scope: Locator) =>
  [...scope.element().querySelectorAll('[data-testid="snap-guide"]')].filter(
    (line) => {
      const box = line.getBoundingClientRect();
      return box.width >= 1 && box.height >= 1;
    },
  ).length;
