import {
  addScreenNode,
  type AddScreenNodeInput,
  selectScreenNodes,
  setStartScreen,
  updateScreenNode,
} from '@polaris/doc-model';
import { vi } from 'vitest';
import { type Locator, page } from 'vitest/browser';
import type * as Y from 'yjs';

export const FRAME_A = { x: 0, y: 0, width: 300, height: 400 };
export const FRAME_B = { x: 400, y: 0, width: 300, height: 400 };
export const BUTTON = { x: 40, y: 300, width: 200, height: 44 };
export const TITLE = { x: 40, y: 60, width: 200, height: 30 };
export const MEMO = { x: 0, y: 460, width: 200, height: 60 };
/** 프레임 왼쪽 위 빈 자리(자식이 없는 곳, 노드 기준 px) */
export const FRAME_CORNER = { x: 6, y: 6 };

function add(doc: Y.Doc, input: AddScreenNodeInput): string {
  const id = addScreenNode(doc, input);
  if (id === null) {
    throw new Error(`${input.type} 노드를 만들지 못했다`);
  }
  return id;
}

/** SCR-010 공고 목록(시작) > 저장 버튼 · 제목 글, SCR-020 저장함, 프레임 밖 검토 메모 */
export function seedPanelDoc(doc: Y.Doc) {
  const frameA = add(doc, {
    type: 'frame',
    parent: null,
    rect: FRAME_A,
    name: '공고 목록',
  });
  updateScreenNode(doc, frameA, { screenId: 'SCR-010' });
  setStartScreen(doc, frameA);
  const button = add(doc, {
    type: 'rectangle',
    parent: frameA,
    rect: BUTTON,
    name: '저장 버튼',
  });
  const title = add(doc, {
    type: 'text',
    parent: frameA,
    rect: TITLE,
    text: '공고 목록',
  });
  const frameB = add(doc, {
    type: 'frame',
    parent: null,
    rect: FRAME_B,
    name: '저장함',
  });
  updateScreenNode(doc, frameB, { screenId: 'SCR-020' });
  const memo = add(doc, {
    type: 'rectangle',
    parent: null,
    rect: MEMO,
    name: '검토 메모',
  });
  return { frameA, frameB, button, title, memo };
}

export const nodeView = (doc: Y.Doc, id: string) =>
  selectScreenNodes(doc).find((node) => node.id === id)!;

export function nodeOf(scope: Locator, id: string): HTMLElement {
  const node = scope
    .element()
    .querySelector<HTMLElement>(`.react-flow__node[data-id="${id}"]`);
  if (!node) {
    throw new Error(`노드 ${id}가 없다`);
  }
  return node;
}

/** 캔버스에서 노드를 눌러 고른다. 프레임은 자식 없는 왼쪽 위를 누른다 */
export async function pick(
  scope: Locator,
  id: string,
  position = FRAME_CORNER,
) {
  await vi.waitFor(() => nodeOf(scope, id));
  await scope.getByTestId(`rf__node-${id}`).click({ position });
}

/** 오른쪽 패널. 왼쪽 레이어 열도 aside라 문서 순서상 뒤(패널 자리)의 것 */
export const panelOf = (scope: Locator) =>
  scope.getByRole('complementary').last();

export async function choose(screen: Locator, label: string, option: string) {
  await screen.getByRole('combobox', { name: label }).click();
  await page.getByRole('option', { name: option }).click();
}
