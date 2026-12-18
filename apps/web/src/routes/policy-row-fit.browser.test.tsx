import { addPolicyTable } from '@polaris/doc-model';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Locator } from 'vitest/browser';
import {
  type HubIds,
  seedStores,
  store,
} from '@/editors/links/testing/planning-hub';
import {
  relatedPanel,
  stubPlanningHub,
} from '@/editors/links/testing/planning-hub-api';
import { overlaps } from '@/shared/testing/rect';
import { type ViewportSize, useViewport } from '@/shared/testing/viewport';
import { OWNER_SHELL, renderAt } from '@/routes/testing/render-route';

/** 서버 없이 문서 연결을 흉내 낸다: 저장된 다섯 문서와 주고받는다 */
vi.mock('@hocuspocus/provider', async (importOriginal) => {
  const original =
    await importOriginal<typeof import('@hocuspocus/provider')>();
  const { hubProvider } = await import('@/editors/links/testing/planning-hub');
  return {
    ...original,
    HocuspocusProvider: hubProvider(original.WebSocketStatus.Connected),
  };
});

const POLICY = '/w/polaris/p/ATLAS/planning/policy';
const SIZES: readonly ViewportSize[] = [
  { width: 1280, height: 800 },
  { width: 1440, height: 900 },
];
/** 표를 왼쪽으로 조금씩 민다(휠 한 번 px) · `#` 칸 일부가 캔버스 안에 남는 만큼 · 표를 화면에서 치우는 px */
const NUDGE = 20;
const KEEP_VISIBLE = 24;
const AWAY = 3000;
/** 전체 보기가 축소 배율(LOD)이 되도록 멀리 둔 표 */
const FAR_TABLE = { x: 9000, y: 7000 };
const ROW = '1행';
const TABLE_TITLE = '회원';

let ids: HubIds;

beforeEach(() => {
  ids = seedStores();
  stubPlanningHub(OWNER_SHELL);
});

const rectOf = (locator: Locator) => locator.element().getBoundingClientRect();

const canvasRect = (): DOMRect => {
  const canvas = document.querySelector('.react-flow');
  if (!canvas) {
    throw new Error('캔버스가 없다');
  }
  return canvas.getBoundingClientRect();
};

const inside = (outer: DOMRect, inner: DOMRect): boolean =>
  inner.left >= outer.left &&
  inner.top >= outer.top &&
  inner.right <= outer.right &&
  inner.bottom <= outer.bottom;

function pan(deltaX: number, deltaY = 0) {
  document.querySelector('.react-flow__pane')?.dispatchEvent(
    new WheelEvent('wheel', {
      deltaX,
      deltaY,
      bubbles: true,
      cancelable: true,
    }),
  );
}

/** 그 행 `#` 칸이 캔버스(패널을 뺀 자리) 안에 다 보인다 */
async function expectRowShown(screen: Locator) {
  const header = screen.getByRole('rowheader', { name: ROW });
  await vi.waitFor(() =>
    expect(inside(canvasRect(), rectOf(header))).toBe(true),
  );
}

describe.each(SIZES)(
  '정책 행 `연결 편집` · 따라가기 도착 화면 맞춤 $width×$height (결정 5 · POL-12 · TR-2)',
  (size) => {
    useViewport(size);

    it('표 왼쪽이 캔버스 밖인 채 `연결 편집`을 누르면 그 행 `#` 칸 · 표 이름이 보이고, 선택 막대가 행 · 표 머리를 가리지 않는다', async () => {
      const { screen } = await renderAt(POLICY);
      const button = screen.getByRole('button', { name: `${ROW} 연결 편집` });
      await expect.element(button).toBeVisible();
      const table = screen.getByTestId('policy-table');
      await vi.waitFor(() => {
        const left = rectOf(table).left;
        if (left >= canvasRect().left) {
          pan(NUDGE);
        }
        expect(left).toBeLessThan(canvasRect().left);
      });
      expect(rectOf(button).right).toBeGreaterThan(
        canvasRect().left + KEEP_VISIBLE,
      );

      const cut = rectOf(button);
      await button.click({
        position: { x: canvasRect().left - cut.left + 1, y: cut.height / 2 },
      });
      await expect
        .element(relatedPanel(screen).getByText('P-1 · 회원 보관'))
        .toBeVisible();

      await expectRowShown(screen.locator);
      const title = table.getByText(TABLE_TITLE, { exact: true });
      const canvas = canvasRect();
      expect(rectOf(title).left).toBeGreaterThanOrEqual(canvas.left);
      expect(rectOf(title).top).toBeGreaterThanOrEqual(canvas.top);
      const bar = screen.getByRole('toolbar', { name: '선택 동작' });
      const header = screen.getByRole('rowheader', { name: ROW });
      for (const covered of [header, title]) {
        expect(overlaps(rectOf(bar), rectOf(covered))).toBe(false);
      }
    });

    it('다른 문서에서 따라가기로 오면(전체 보기가 축소 배율이어도) 그 행 `#` 칸이 보인다', async () => {
      addPolicyTable(store('policy'), { title: '먼 표', at: FAR_TABLE });
      const { screen } = await renderAt(`${POLICY}?anchor=${ids.policyRow}`);
      await expect
        .element(relatedPanel(screen).getByText('P-1 · 회원 보관'))
        .toBeVisible();
      await expectRowShown(screen.locator);
    });

    it('편집기가 열린 채 표를 화면에서 치운 뒤 그 행 주소로 오면 그 행 `#` 칸이 보인다', async () => {
      const { screen, router } = await renderAt(POLICY);
      const table = screen.getByTestId('policy-table');
      await expect.element(table).toBeVisible();
      pan(AWAY, AWAY);
      await expect.element(table).not.toBeInTheDocument();

      router.history.push(`${POLICY}?anchor=${ids.policyRow}`);
      await expect
        .element(relatedPanel(screen).getByText('P-1 · 회원 보관'))
        .toBeVisible();

      await expectRowShown(screen.locator);
    });
  },
);
