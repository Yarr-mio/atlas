import { afterEach, describe, expect, it, vi } from 'vitest';
import { useViewport } from '@/shared/testing/viewport';
import {
  BUG_AT,
  bugDetail,
  ME,
  stubBugDetail,
} from '@/routes/testing/qa-bug-stub';
import { PROJECT_PATH } from '@/routes/testing/qa-detail-stub';
import { renderAt } from '@/routes/testing/render-route';

afterEach(() => {
  vi.restoreAllMocks();
});

describe('기록의 재검증 환경', () => {
  useViewport({ width: 1280, height: 800 });

  it('재검증 환경을 환경이라는 말과 함께 보인다', async () => {
    stubBugDetail(
      bugDetail({
        activities: [
          {
            id: '0193f6b0-0000-7000-8000-000000000101',
            actor: ME,
            via: 'DEV',
            body: '재검증 실패 · 아직 남음',
            detail: null,
            createdAt: BUG_AT,
          },
        ],
      }),
      (item) => item,
    );
    const { screen } = await renderAt(`${PROJECT_PATH}/qa/bugs/BUG-12`);
    await expect.element(screen.getByText(/ · 환경 DEV · /)).toBeVisible();
  });
});
