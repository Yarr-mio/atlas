import type { VersionStatus } from '@polaris/schema';
import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-react';
import { DocHeader } from '@/features/planning-document/components/DocHeader';

const EXPORT_ITEMS = ['Word로 내보내기', 'PDF로 내보내기', '버전'];
const NEW_VERSION = '새 버전';
const VERSION_TEXT = /^v\d/;
const TAGGED: VersionStatus = {
  currentLabel: '1.0.0',
  changing: false,
  tagged: true,
  maxLabel: '1.1.0',
  saved: true,
  currentApproved: false,
};

describe('문서 머리 `⋯` (C-4 · G04 · W04 결정 1)', () => {
  it('누르면 메뉴가 열리고, 버전 상태를 받기 전에는 항목이 모두 꺼져 있으며 내보내기가 꺼진 이유가 보인다', async () => {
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
      .element(menu.getByText('내보내기는 아직 준비 중입니다.'))
      .toBeVisible();
  });

  it('`버전`은 버전 상태를 받은 뒤 켜지고 버전 목록을 연다(C13)', async () => {
    const onOpenVersions = vi.fn<() => void>();
    const screen = await render(
      <DocHeader kind="prd" version={TAGGED} onOpenVersions={onOpenVersions} />,
    );
    await screen.getByRole('button', { name: '문서 더보기' }).click();
    const menu = screen.getByRole('menu', { name: '문서 더보기' });
    await menu.getByRole('menuitem', { name: '버전' }).click();
    expect(onOpenVersions).toHaveBeenCalledOnce();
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

describe('문서 머리 버전 표시 · `새 버전` (C-4 · CD-11 · CD-12)', () => {
  it('태그가 없으면 버전 줄이 없고 `새 버전`이 켜져 있다(AC-CD-01)', async () => {
    const screen = await render(
      <DocHeader
        kind="prd"
        version={{
          currentLabel: null,
          changing: false,
          tagged: false,
          maxLabel: null,
          saved: true,
          currentApproved: false,
        }}
      />,
    );
    await expect
      .element(screen.getByRole('button', { name: NEW_VERSION }))
      .toBeEnabled();
    expect(screen.getByText(VERSION_TEXT).query()).toBeNull();
  });

  it('현재 버전 뒤 변경이 없으면 `v1.0.0`, `새 버전`은 꺼져 있다(AC-CD-08)', async () => {
    const screen = await render(<DocHeader kind="policy" version={TAGGED} />);
    await expect
      .element(screen.getByText('v1.0.0', { exact: true }))
      .toBeVisible();
    await expect
      .element(screen.getByRole('button', { name: NEW_VERSION }))
      .toBeDisabled();
  });

  it('변경 중이면 `v1.0.0에서 변경 중`, `새 버전`이 켜져 있다', async () => {
    const screen = await render(
      <DocHeader kind="screens" version={{ ...TAGGED, changing: true }} />,
    );
    await expect
      .element(screen.getByText('v1.0.0에서 변경 중', { exact: true }))
      .toBeVisible();
    await expect
      .element(screen.getByRole('button', { name: NEW_VERSION }))
      .toBeEnabled();
  });

  it('버전 상태를 받기 전에는 버전 줄 없이 `새 버전`을 꺼 둔다', async () => {
    const screen = await render(<DocHeader kind="ia" />);
    await expect
      .element(screen.getByRole('button', { name: NEW_VERSION }))
      .toBeDisabled();
    expect(screen.getByText(VERSION_TEXT).query()).toBeNull();
  });
});
