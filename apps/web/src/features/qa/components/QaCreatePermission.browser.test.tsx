import { describe, expect, it, vi } from 'vitest';
import {
  KEY,
  stubCreate,
  TEAM_NAME,
  WS,
} from '@/features/qa/testing/qa-create-stub';
import { renderQaList } from '@/features/qa/testing/render-qa-list';
import { useViewport } from '@/shared/testing/viewport';

vi.mock('@/features/qa/lib/can-create', () => ({
  canCreateQa: () => false,
}));

describe('L02 만들기 권한', () => {
  useViewport({ width: 1280, height: 800 });

  it('qa.create가 없으면 버튼이 없고 ?new=1이어도 모달을 열지 않는다', async () => {
    stubCreate();
    const { screen } = await renderQaList({
      ws: WS,
      projectKey: KEY,
      teamName: TEAM_NAME,
      createOpen: true,
    });
    await expect
      .element(screen.getByRole('heading', { name: 'QA 건' }))
      .toBeVisible();
    await expect
      .element(screen.getByRole('button', { name: '새 QA 건' }))
      .not.toBeInTheDocument();
    await expect
      .element(screen.getByRole('dialog', { name: '새 QA 건' }))
      .not.toBeInTheDocument();
  });
});
