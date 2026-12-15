import { selectScreenNodes } from '@polaris/doc-model';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import type { Locator } from 'vitest/browser';
import type * as Y from 'yjs';
import {
  MEMO,
  openSelection,
  viewOf,
} from '@/editors/design-canvas/selection/components/selection-fixture';
import {
  centerOf,
  dragBetween,
  flowNode,
  waitForNode,
} from '@/editors/design-canvas/testing/canvas-pointer';
import { UNDO_KEYS } from '@/shared/testing/keys';

const VIEWPORT = { width: 1400, height: 1000 };
const ALT_MOVE = { x: 140, y: 60 };
const NODE_SELECTOR = '.react-flow__node';

const rowOf = (scope: Locator, name: string) =>
  scope.getByRole('tree').getByRole('treeitem', { name, exact: true });
const named = (doc: Y.Doc, name: string) =>
  selectScreenNodes(doc).filter((node) => node.name === name);

/** 끄는 동안 노드 상자 자리를 모두 적는다: 원본 자리 · 그 밖의 새 노드 자리 */
function watchNodes(scope: Element, id: string) {
  const original = new Set<string>();
  const others = new Set<string>();
  const nodes = scope.querySelector('.react-flow__nodes')!;
  const before = new Set(
    [...nodes.querySelectorAll(NODE_SELECTOR)].map((node) =>
      node.getAttribute('data-id'),
    ),
  );
  const record = () => {
    for (const node of nodes.querySelectorAll<HTMLElement>(NODE_SELECTOR)) {
      const at = node.style.transform;
      const nodeId = node.getAttribute('data-id');
      if (nodeId === id) {
        original.add(at);
      } else if (!before.has(nodeId)) {
        others.add(at);
      }
    }
  };
  record();
  const observer = new MutationObserver(record);
  observer.observe(nodes, {
    subtree: true,
    childList: true,
    attributes: true,
    attributeFilter: ['style'],
  });
  return {
    stop: () => {
      observer.disconnect();
      return { original, others };
    },
  };
}

describe('디자인 캔버스 복제 끌기 모습 (W07-fix3 · 결정 10)', () => {
  const original = { width: window.innerWidth, height: window.innerHeight };
  beforeAll(() => page.viewport(VIEWPORT.width, VIEWPORT.height));
  afterAll(() => page.viewport(original.width, original.height));

  it('실제 포인터: Option/Alt로 끄는 동안 원본은 제자리이고 복사본 미리보기가 움직인다. 놓으면 복사본, ⌘Z 한 번', async () => {
    const { doc, seeded, scope } = await openSelection();
    await rowOf(scope, 'M').click();
    await waitForNode(scope.element(), seeded.memo);
    const from = centerOf(flowNode(scope.element(), seeded.memo));
    const startAt = flowNode(scope.element(), seeded.memo).style.transform;

    const watch = watchNodes(scope.element(), seeded.memo);
    await userEvent.keyboard('{Alt>}');
    await dragBetween(scope, from, {
      x: from.x + ALT_MOVE.x,
      y: from.y + ALT_MOVE.y,
    });
    await userEvent.keyboard('{/Alt}');
    const seen = watch.stop();

    expect([...seen.original]).toEqual([startAt]);
    expect(seen.others.size).toBeGreaterThan(1);
    await vi.waitFor(() => expect(named(doc, 'M')).toHaveLength(2));
    expect(viewOf(doc, seeded.memo)).toMatchObject({ x: MEMO.x, y: MEMO.y });
    await expect
      .element(rowOf(scope, 'M').nth(1))
      .toHaveAttribute('aria-selected', 'true');

    await userEvent.keyboard(UNDO_KEYS);
    await vi.waitFor(() => expect(named(doc, 'M')).toHaveLength(1));
    expect(viewOf(doc, seeded.memo)).toMatchObject({ x: MEMO.x, y: MEMO.y });
  });
});
