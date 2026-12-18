import { addPrdRow, setPrdCell } from '@polaris/doc-model';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { seedStores, store } from '@/editors/links/testing/planning-hub';
import { stubPlanningHub } from '@/editors/links/testing/planning-hub-api';
import { useViewport } from '@/shared/testing/viewport';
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

const VIEWPORT = { width: 1280, height: 800 };
const PRD = '/w/polaris/p/ATLAS/planning/prd';
/** 본문이 화면보다 길어 스크롤되도록 FR을 채운다 */
const EXTRA_FRS = 30;
/** 브리핑 #27에서 7번 중 2번꼴로 밀렸다: 그보다 여러 번 되풀이한다 */
const ARRIVALS = 12;

let lastFr: string;

beforeEach(() => {
  seedStores();
  stubPlanningHub(OWNER_SHELL);
  const prd = store('prd');
  for (let index = 0; index < EXTRA_FRS; index += 1) {
    lastFr = addPrdRow(prd, 'functional');
    setPrdCell(prd, { rowId: lastFr, column: 'title' }, `요구 ${index + 1}`);
  }
});

describe('FR 주소 도착 뒤 앱 틀 (결정 2 · 브리핑 #27 · C-6)', () => {
  useViewport(VIEWPORT);

  it('아래쪽 FR 주소로 여러 번 도착해도 페이지가 스크롤되지 않고 상단 바와 그 FR 행이 보인다', async () => {
    const page = document.scrollingElement ?? document.documentElement;
    for (let time = 0; time < ARRIVALS; time += 1) {
      const { screen } = await renderAt(`${PRD}?anchor=${lastFr}`);
      const table = screen.getByRole('table', { name: '기능 요구사항' });
      const picked = table.getByRole('button', { name: '연결', pressed: true });
      await expect.element(picked).toBeInViewport();

      expect(page.scrollTop).toBe(0);
      expect(page.scrollHeight).toBe(page.clientHeight);
      const path = screen.getByRole('navigation', { name: '경로' });
      expect(path.element().getBoundingClientRect().top).toBeGreaterThanOrEqual(
        0,
      );
      await screen.unmount();
    }
  });
});
