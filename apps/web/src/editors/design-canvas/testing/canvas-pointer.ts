import type { ScreenPoint } from '@polaris/doc-model';
import { expect, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import type { Locator } from 'vitest/browser';
import { HALF } from '@/shared/geometry';

const DRAG_STEPS = 12;

/** 캔버스 노드 DOM(React Flow 노드 상자) */
export function flowNode(scope: Element, id: string): HTMLElement {
  const node = scope.querySelector<HTMLElement>(
    `.react-flow__node[data-id="${id}"]`,
  );
  if (!node) {
    throw new Error(`노드 ${id}가 없다`);
  }
  return node;
}

/** 지금 배율(캔버스 1px의 화면 px) */
export function zoomOf(scope: Element): number {
  const viewport = scope.querySelector<HTMLElement>('.react-flow__viewport');
  const match = /scale\(([\d.]+)\)/.exec(viewport?.style.transform ?? '');
  return Number(match?.[1] ?? 1);
}

/** 화면 점 → 그리기 덮개 기준 점 */
function inOverlay(overlay: Locator, client: ScreenPoint): ScreenPoint {
  const box = overlay.element().getBoundingClientRect();
  return { x: client.x - box.left, y: client.y - box.top };
}

/** 그리기 덮개 위에서 실제 포인터로 끈다(누름 → 여러 번 움직임 → 놓음). 화면 좌표 */
export async function dragOnCanvas(
  overlay: Locator,
  from: ScreenPoint,
  to: ScreenPoint,
): Promise<void> {
  await expect.element(overlay).toBeVisible();
  await userEvent.dragAndDrop(overlay, overlay, {
    sourcePosition: inOverlay(overlay, from),
    targetPosition: inOverlay(overlay, to),
    steps: DRAG_STEPS,
  });
}

/** 그리기 덮개 위 한 점을 실제 포인터로 누른다 */
export async function clickOnCanvas(
  overlay: Locator,
  at: ScreenPoint,
): Promise<void> {
  await expect.element(overlay).toBeVisible();
  await overlay.click({ position: inOverlay(overlay, at) });
}

/** 요소 안 비율 자리의 화면 점 */
export function pointIn(
  element: Element,
  fx = 1 / HALF,
  fy = 1 / HALF,
): ScreenPoint {
  const box = element.getBoundingClientRect();
  return { x: box.left + box.width * fx, y: box.top + box.height * fy };
}

const sameBox = (a: DOMRect | undefined, b: DOMRect) =>
  a !== undefined &&
  a.left === b.left &&
  a.top === b.top &&
  a.width === b.width;

/** 노드가 그려지고 처음 전체 보기로 화면이 자리 잡을 때까지 기다린다(그 뒤에 화면 좌표를 잰다) */
export async function waitForNode(scope: Element, id: string) {
  let previous: DOMRect | undefined;
  await vi.waitFor(() => {
    const box = flowNode(scope, id).getBoundingClientRect();
    const settled = sameBox(previous, box);
    previous = box;
    expect(settled).toBe(true);
  });
}

/** 요소가 캔버스(덮개)에 보이는 부분의 가운데 화면 점. 오른쪽 패널이 열려 화면이 옮겨져도 캔버스 안을 누른다 */
export function visiblePointIn(element: Element, view: Element): ScreenPoint {
  const a = element.getBoundingClientRect();
  const b = view.getBoundingClientRect();
  const left = Math.max(a.left, b.left);
  const right = Math.min(a.right, b.right);
  const top = Math.max(a.top, b.top);
  const bottom = Math.min(a.bottom, b.bottom);
  return { x: (left + right) / HALF, y: (top + bottom) / HALF };
}

/**
 * 실제 포인터로 화면 점 from에서 to까지 끈다(누름 → 여러 번 움직임 → 놓음). 누른 곳의 요소(노드 · 손잡이 · 빈 캔버스)가
 * 그대로 받는다. scope는 두 점을 담은 화면 상자
 */
export async function dragBetween(
  scope: Locator,
  from: ScreenPoint,
  to: ScreenPoint,
): Promise<void> {
  const box = scope.element().getBoundingClientRect();
  await userEvent.dragAndDrop(scope, scope, {
    sourcePosition: { x: from.x - box.left, y: from.y - box.top },
    targetPosition: { x: to.x - box.left, y: to.y - box.top },
    steps: DRAG_STEPS,
  });
}

/** 요소 가운데 화면 점 */
export const centerOf = (element: Element): ScreenPoint => pointIn(element);
