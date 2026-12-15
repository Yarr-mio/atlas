import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-react';
import { DocHeader } from '@/features/planning-document/components/DocHeader';

const EXPORT_ITEMS = ['Word로 내보내기', 'PDF로 내보내기', '버전'];

describe('문서 머리 `⋯` (C-4 · G04 · W04 결정 1)', () => {
  it('누르면 메뉴가 열리고, 항목은 모두 꺼져 있으며 꺼진 이유가 보인다', async () => {
    const screen = await render(<DocHeader kind="prd" />);
    const more = screen.getByRole('button', { name: '문서 더보기' });
    await expect.element(more).toBeVisible();

    await more.click();
    const menu = screen.getByRole('menu', { name: '문서 더보기' });
    await expect.element(menu).toBeVisible();
    for (const name of EXPORT_ITEMS) {
      await expect.element(menu.getByRole('menuitem', { name })).toBeDisabled();
    }
    await expect
      .element(menu.getByText('내보내기 · 버전은 아직 준비 중입니다.'))
      .toBeVisible();
  });

  it('Word 내보내기는 PRD에만 있다', async () => {
    const screen = await render(<DocHeader kind="policy" />);
    await screen.getByRole('button', { name: '문서 더보기' }).click();
    const menu = screen.getByRole('menu', { name: '문서 더보기' });
    await expect
      .element(menu.getByRole('menuitem', { name: 'PDF로 내보내기' }))
      .toBeDisabled();
    expect(
      menu.getByRole('menuitem', { name: 'Word로 내보내기' }).query(),
    ).toBeNull();
  });
});
