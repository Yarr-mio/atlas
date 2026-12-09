import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-react';
import { Badge } from '@/ui/Badge';
import type { BadgeTone } from '@/ui/Badge';
import { tokenColor } from '@/ui/testing/token-color';

const STATUS_TONES: Exclude<BadgeTone, 'outline'>[] = [
  'neutral',
  'info',
  'review',
  'success',
  'warning',
  'danger',
];

describe('Badge', () => {
  it.each(STATUS_TONES)(
    '%s 톤은 status 토큰의 bg · fg를 쓴다',
    async (tone) => {
      const screen = await render(<Badge tone={tone}>상태</Badge>);
      const style = getComputedStyle(screen.getByText('상태').element());
      expect(style.backgroundColor).toBe(tokenColor(`status-${tone}-bg`));
      expect(style.color).toBe(tokenColor(`status-${tone}-fg`));
    },
  );

  it('outline 톤은 흰 배경 · 보조 글자다', async () => {
    const screen = await render(<Badge tone="outline">FE</Badge>);
    const style = getComputedStyle(screen.getByText('FE').element());
    expect(style.backgroundColor).toBe(tokenColor('surface'));
    expect(style.color).toBe(tokenColor('text-secondary'));
  });

  it('dot을 켜면 톤의 점 색이 보인다', async () => {
    const screen = await render(
      <Badge tone="success" dot>
        완료
      </Badge>,
    );
    const dot = screen.getByTestId('badge-dot').element();
    expect(getComputedStyle(dot).backgroundColor).toBe(
      tokenColor('status-success-dot'),
    );
  });

  it('모서리는 알약 모양이다', async () => {
    const screen = await render(<Badge>할 일</Badge>);
    const badge = screen.getByText('할 일').element();
    const radius = parseFloat(getComputedStyle(badge).borderTopLeftRadius);
    expect(radius).toBeGreaterThanOrEqual(
      badge.getBoundingClientRect().height / 2,
    );
  });

  it('dot이 없으면 점을 그리지 않는다', async () => {
    const screen = await render(<Badge>할 일</Badge>);
    expect(screen.getByTestId('badge-dot').elements()).toHaveLength(0);
  });
});
