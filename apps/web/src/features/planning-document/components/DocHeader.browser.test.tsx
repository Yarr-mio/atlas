import type { VersionStatus } from '@polaris/schema';
import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-react';
import { DocHeader } from '@/features/planning-document/components/DocHeader';

const MENU_ITEMS = ['Word로 내보내기', 'PDF로 내보내기', '버전'];
const NEW_VERSION = '새 버전';
const VERSION_TEXT = /^v\d/;
const TAGGED: VersionStatus = {
  currentLabel: '1.0.0',
  changing: false,
  tagged: true,
  maxLabel: '1.1.0',
  saved: true,
  currentApproved: false,
  draftChangeSummary: null,
  draftChangeReason: null,
};

const MORE = '문서 더보기';

async function openMore(screen: Awaited<ReturnType<typeof render>>) {
  await screen.getByRole('button', { name: MORE }).click();
  const menu = screen.getByRole('menu', { name: MORE });
  await expect.element(menu).toBeVisible();
  return menu;
}

describe('문서 머리 `⋯` (C-4 · G04 · PRD-14)', () => {
  it('문서 내용 · 버전 상태를 받기 전에는 항목이 모두 꺼져 있다', async () => {
    const screen = await render(<DocHeader kind="prd" />);
    const menu = await openMore(screen);
    for (const name of MENU_ITEMS) {
      await expect.element(menu.getByRole('menuitem', { name })).toBeDisabled();
    }
  });

  it('PRD는 `Word로 내보내기` · `PDF로 내보내기`가 켜지고 누르면 그 형식으로 내보낸다', async () => {
    const onExport = vi.fn<(format: string) => void>();
    const screen = await render(<DocHeader kind="prd" onExport={onExport} />);
    let menu = await openMore(screen);
    await menu.getByRole('menuitem', { name: 'Word로 내보내기' }).click();
    expect(onExport).toHaveBeenLastCalledWith('docx');
    menu = await openMore(screen);
    await menu.getByRole('menuitem', { name: 'PDF로 내보내기' }).click();
    expect(onExport).toHaveBeenLastCalledWith('pdf');
  });

  it('`버전`은 버전 상태를 받은 뒤 켜지고 버전 목록을 연다(C13)', async () => {
    const onOpenVersions = vi.fn<() => void>();
    const screen = await render(
      <DocHeader kind="prd" version={TAGGED} onOpenVersions={onOpenVersions} />,
    );
    const menu = await openMore(screen);
    await menu.getByRole('menuitem', { name: '버전' }).click();
    expect(onOpenVersions).toHaveBeenCalledOnce();
  });

  it('다른 기획 문서는 `PDF로 내보내기`만 있다(Word는 PRD만)', async () => {
    const screen = await render(
      <DocHeader kind="policy" onExport={vi.fn<(format: string) => void>()} />,
    );
    const menu = await openMore(screen);
    await expect
      .element(menu.getByRole('menuitem', { name: 'PDF로 내보내기' }))
      .toBeEnabled();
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
          draftChangeSummary: null,
          draftChangeReason: null,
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
