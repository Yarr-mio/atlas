import { afterEach, describe, expect, it, vi } from 'vitest';
import { useViewport } from '@/shared/testing/viewport';
import {
  ISSUE_PATH,
  stubIssueDetail,
} from '@/routes/testing/issue-detail-fakes';
import { renderAt } from '@/routes/testing/render-route';

vi.mock('@/editors/markdown/components/MarkdownPreview', () => ({
  MarkdownPreview: () => {
    throw new Error('미리보기 실패');
  },
}));

const BODY = '**굵은 글** 원문';

afterEach(() => {
  vi.restoreAllMocks();
});

describe('설명 미리보기가 실패할 때(E04)', () => {
  useViewport({ width: 1280, height: 800 });

  it('그 자리에 원문이 보이고 고치기와 나머지 화면은 그대로 쓴다', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const server = stubIssueDetail();
    Object.assign(server.store.issues[0] ?? {}, { bodyMd: BODY });
    const { screen } = await renderAt(ISSUE_PATH);
    const body = screen.getByRole('region', { name: '설명' });
    await expect.element(body.getByText(BODY)).toBeVisible();
    await expect
      .element(screen.getByRole('button', { name: '인계', exact: true }))
      .toBeVisible();
    await body.getByRole('button', { name: '고치기' }).click();
    await expect
      .element(screen.getByRole('textbox', { name: '설명' }))
      .toHaveValue(BODY);
  });
});
