import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-react';
import { ConnectionNotices } from '@/features/document-presence';
import { NOTICE_COPY } from '@/features/document-presence/lib/notice-copy';
import { type CollabConnection, ConnectionStatus } from '@/shared/collab';

const SYNCED: CollabConnection = {
  status: ConnectionStatus.Connected,
  synced: true,
  loaded: true,
  denied: null,
  storeRejected: null,
  pending: false,
};

const LOST: CollabConnection = {
  ...SYNCED,
  status: ConnectionStatus.Disconnected,
  synced: false,
  pending: true,
};

const JUST_UNDER_MS = 1900;
const PAST_DELAY_MS = 200;

describe('ConnectionNotices (C19 · LB-6)', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('2초 넘게 끊기면 토스트, 다시 연결되고 서버가 다 받으면 조용히 닫는다', async () => {
    const screen = await render(<ConnectionNotices connection={SYNCED} />);
    await screen.rerender(<ConnectionNotices connection={LOST} />);
    await vi.advanceTimersByTimeAsync(JUST_UNDER_MS);
    expect(screen.container.textContent).toBe('');

    await vi.advanceTimersByTimeAsync(PAST_DELAY_MS);
    await expect
      .element(screen.getByRole('alert'))
      .toHaveTextContent(NOTICE_COPY.disconnected);

    await screen.rerender(
      <ConnectionNotices connection={{ ...SYNCED, pending: true }} />,
    );
    await expect.element(screen.getByRole('alert')).toBeVisible();
    await screen.rerender(<ConnectionNotices connection={SYNCED} />);
    await expect.element(screen.getByRole('alert')).not.toBeInTheDocument();
  });

  it('첫 동기화 전에는 띄우지 않고, 사용자가 닫을 수 있다', async () => {
    const screen = await render(
      <ConnectionNotices connection={{ ...LOST, pending: false }} />,
    );
    await vi.advanceTimersByTimeAsync(JUST_UNDER_MS + PAST_DELAY_MS);
    expect(screen.container.textContent).toBe('');

    await screen.rerender(<ConnectionNotices connection={SYNCED} />);
    await screen.rerender(<ConnectionNotices connection={LOST} />);
    await vi.advanceTimersByTimeAsync(JUST_UNDER_MS + PAST_DELAY_MS);
    await screen.getByRole('button', { name: '닫기' }).click();
    await expect.element(screen.getByRole('alert')).not.toBeInTheDocument();
  });

  it('저장 검증 실패 신호마다 오류 토스트를 연다 (LB-6c)', async () => {
    const signal = { type: 'store_rejected' as const, paths: ['items.x.pos'] };
    const screen = await render(<ConnectionNotices connection={SYNCED} />);
    await screen.rerender(
      <ConnectionNotices connection={{ ...SYNCED, storeRejected: signal }} />,
    );
    await expect
      .element(screen.getByRole('alert'))
      .toHaveTextContent(NOTICE_COPY.storeRejected);
  });
});
