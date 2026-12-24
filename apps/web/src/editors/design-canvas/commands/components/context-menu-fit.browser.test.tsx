import { afterEach, describe, expect, it, vi } from 'vitest';
import { page } from 'vitest/browser';
import type * as Y from 'yjs';
import { addNode } from '@/editors/design-canvas/testing/add-node';
import {
  flowNode,
  waitForNode,
} from '@/editors/design-canvas/testing/canvas-pointer';
import { renderCollabDesignCanvas } from '@/editors/design-canvas/testing/collab-design-canvas-page';
import { useViewport } from '@/shared/testing/viewport';
import {
  FILE_EXPORT_TEST_MS,
  FILE_EXPORT_WAIT_MS,
} from '@/shared/testing/wait-timeout';

vi.setConfig({ testTimeout: FILE_EXPORT_TEST_MS });

const VIEWPORT = { width: 1440, height: 900 };
const SHORT_VIEWPORT = { width: 1440, height: 600 };
/** 모바일 화면 프레임: 처음 맞춤 뒤 프레임 아래 끝이 창 아래쪽에 온다 */
const FRAME = { x: 0, y: 0, width: 390, height: 844 };
/** 프레임 아래 끝에서 위로 떨어진 우클릭 자리(노드 기준 px) */
const BOTTOM_GAP = 12;
const LEFT_GAP = 20;
const PNG_TYPE = 'image/png';

const seed = (doc: Y.Doc) =>
  addNode(doc, { type: 'frame', parent: null, rect: FRAME, name: '공고 목록' });

const menu = () => page.getByRole('menu', { name: '편집 메뉴' });
const exportItem = () =>
  menu().getByRole('menuitem', { name: 'PNG로 내보내기' });

/** 창 크기 문서 화면에 프레임 하나를 열고, 프레임 아래쪽 빈 곳을 우클릭한다 */
async function rightClickFrameBottom(box: { width: number; height: number }) {
  const { screen, seeded } = await renderCollabDesignCanvas(seed, ['a'], {
    box,
  });
  const scope = screen.getByTestId('a');
  await waitForNode(scope.element(), seeded);
  const node = flowNode(scope.element(), seeded);
  const { height } = node.getBoundingClientRect();
  await page.elementLocator(node).click({
    button: 'right',
    position: { x: LEFT_GAP, y: height - BOTTOM_GAP },
  });
  await expect.element(menu()).toBeVisible();
  return menu().element().getBoundingClientRect();
}

const insideWindow = (box: DOMRect) =>
  box.left >= 0 &&
  box.top >= 0 &&
  box.right <= window.innerWidth &&
  box.bottom <= window.innerHeight;

/** 메뉴 항목을 마우스로 누를 수 있다: 가운데 점에서 맨 위 요소가 그 항목이다 */
function hitAtCenter(element: Element): boolean {
  const box = element.getBoundingClientRect();
  const hit = document.elementFromPoint(
    box.left + box.width / 2,
    box.top + box.height / 2,
  );
  return hit !== null && element.contains(hit);
}

/** 내보내기를 가로챈다: PNG 인코딩(toBlob)은 바로 끝내고, 내려받기(링크 누르기)는 기록만 한다 */
function catchDownloads() {
  vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation(
    (callback: BlobCallback) => callback(new Blob([], { type: PNG_TYPE })),
  );
  vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:export');
  return vi
    .spyOn(HTMLAnchorElement.prototype, 'click')
    .mockImplementation(() => undefined);
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('우클릭 메뉴 창 안 맞춤 (W08-fix1 · 결정 2)', () => {
  describe('900px 창', () => {
    useViewport(VIEWPORT);

    it('창 아래쪽에서 연 노드 메뉴가 위로 뒤집혀 창 안에 있고, 맨 아래 `PNG로 내보내기`를 클릭으로 누른다', async () => {
      const downloads = catchDownloads();
      const box = await rightClickFrameBottom(VIEWPORT);
      expect(insideWindow(box)).toBe(true);
      const item = exportItem();
      await expect.element(item).toBeEnabled();
      expect(hitAtCenter(item.element())).toBe(true);

      await item.click();
      await expect.element(menu()).not.toBeInTheDocument();
      await vi.waitFor(() => expect(downloads).toHaveBeenCalled(), {
        timeout: FILE_EXPORT_WAIT_MS,
      });
    });
  });

  describe('600px 창(메뉴가 창보다 큼)', () => {
    useViewport(SHORT_VIEWPORT);

    it('메뉴 높이를 창 높이로 줄이고 메뉴 안에서 스크롤해 `PNG로 내보내기`를 누른다', async () => {
      const downloads = catchDownloads();
      const box = await rightClickFrameBottom(SHORT_VIEWPORT);
      expect(insideWindow(box)).toBe(true);
      const element = menu().element();
      expect(element.scrollHeight).toBeGreaterThan(element.clientHeight);

      await exportItem().click();
      await vi.waitFor(() => expect(downloads).toHaveBeenCalled(), {
        timeout: FILE_EXPORT_WAIT_MS,
      });
    });
  });
});
