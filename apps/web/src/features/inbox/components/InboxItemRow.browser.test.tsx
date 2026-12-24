import type { InboxItem } from '@polaris/schema';
import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-react';
import { InboxItemRow } from '@/features/inbox/components/InboxItemRow';

const NOW = new Date('2026-12-25T00:00:00Z');
const RESOLVED_AT = '2026-12-25T00:00:00Z';

function bugItem(urgent: boolean, resolvedAt: string | null = null): InboxItem {
  return {
    id: '0193f6b0-0000-7000-8000-000000000001',
    kind: 'qa_bug_assigned',
    actor: { id: '0193f6b0-0000-7000-8000-000000000002', name: '하늘' },
    target: {
      type: 'qa_bug',
      projectKey: 'ATLAS',
      bugReportId: '0193f6b0-0000-7000-8000-000000000011',
      seq: 11,
      bugKey: 'BUG-11',
      title: '로그인 안 됨',
      urgent,
    },
    createdAt: '2026-12-24T23:59:30Z',
    resolvedAt,
  };
}

async function renderRow(item: InboxItem) {
  const screen = await render(
    <ul className="w-100">
      <InboxItemRow item={item} now={NOW} onOpen={() => undefined} />
    </ul>,
  );
  const row = screen.getByRole('button');
  await expect.element(row).toBeVisible();
  const background = getComputedStyle(row.element()).backgroundColor;
  return { screen, background, tag: screen.getByText('긴급', { exact: true }) };
}

describe('긴급 버그 리포트 알림', () => {
  it('처리할 긴급 알림만 바탕색이 있고 시간 옆에 긴급이 보인다', async () => {
    const plain = await renderRow(bugItem(false));
    await expect.element(plain.tag).not.toBeInTheDocument();
    await plain.screen.unmount();

    const urgent = await renderRow(bugItem(true));
    await expect.element(urgent.tag).toBeVisible();
    await expect
      .element(urgent.screen.getByText('하늘 · 방금 · 긴급'))
      .toBeVisible();
    await expect
      .element(urgent.screen.getByText('BUG-11 로그인 안 됨 · 담당 지정'))
      .toBeVisible();
    expect(urgent.background).not.toBe(plain.background);
    await urgent.screen.unmount();

    const resolved = await renderRow(bugItem(true, RESOLVED_AT));
    await expect.element(resolved.tag).toBeVisible();
    expect(resolved.background).toBe(plain.background);
  });
});
