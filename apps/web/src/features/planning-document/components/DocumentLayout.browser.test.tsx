import { useState } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { DocumentLayout } from '@/features/planning-document/components/DocumentLayout';
import { RightPanel } from '@/shared/right-panel';

const WIDE = { width: 1280, height: 800 };
const NARROW = { width: 700, height: 800 };
const PANEL = '항목 상세';

/** 편집기처럼 버튼을 누르면 오른쪽 패널을 그린다 */
function FakeEditor() {
  const [open, setOpen] = useState(false);
  return (
    <div className="h-[2000px]">
      <button type="button" onClick={() => setOpen(true)}>
        항목 열기
      </button>
      {open && (
        <RightPanel title={PANEL} onClose={() => setOpen(false)}>
          <p>상세 내용</p>
        </RightPanel>
      )}
    </div>
  );
}

async function renderLayout() {
  const screen = await render(
    <div className="flex h-[600px] flex-col">
      <DocumentLayout>
        <FakeEditor />
      </DocumentLayout>
    </div>,
  );
  const opener = screen.getByRole('button', { name: '항목 열기' });
  const panel = screen.getByRole('complementary', { name: PANEL });
  return { screen, opener, panel };
}

afterEach(async () => {
  await page.viewport(WIDE.width, WIDE.height);
});

describe('오른쪽 패널 틀 (POL-9 · C+8)', () => {
  it('편집기가 열면 본문 폭을 줄여 오른쪽에 붙고, ×로 닫는다', async () => {
    await page.viewport(WIDE.width, WIDE.height);
    const { screen, opener, panel } = await renderLayout();
    const fullWidth = opener.element().parentElement!.getBoundingClientRect();

    await opener.click();
    await expect.element(panel).toBeVisible();
    const body = opener.element().parentElement!.getBoundingClientRect();
    const box = panel.element().getBoundingClientRect();
    expect(body.width).toBeLessThan(fullWidth.width);
    expect(box.left).toBeGreaterThanOrEqual(body.right);

    await screen.getByRole('button', { name: '패널 닫기' }).click();
    await expect.element(panel).not.toBeInTheDocument();
  });

  it('좁은 창에서는 본문 아래에 붙여 연다', async () => {
    await page.viewport(NARROW.width, NARROW.height);
    const { opener, panel } = await renderLayout();
    await opener.click();
    await expect.element(panel).toBeVisible();
    const scroller = opener.element().parentElement!.parentElement!;
    expect(panel.element().getBoundingClientRect().top).toBeGreaterThanOrEqual(
      scroller.getBoundingClientRect().bottom,
    );
  });
});
