import { expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-react';
import type { FollowRequest } from '@/editors/links';
import { useRevealRow } from '@/editors/prd/hooks/use-reveal-row';

function Row({ reveal }: { reveal?: FollowRequest }) {
  return (
    <table>
      <tbody>
        <tr ref={useRevealRow(reveal)} />
      </tbody>
    </table>
  );
}

it('같은 행을 다시 따라가도 요청마다 스크롤한다 (이슈 208)', async () => {
  const scroll = vi.spyOn(Element.prototype, 'scrollIntoView');
  const first = { itemId: 'fr' };
  const screen = await render(<Row reveal={first} />);
  expect(scroll).toHaveBeenCalledTimes(1);
  await screen.rerender(<Row reveal={first} />);
  expect(scroll).toHaveBeenCalledTimes(1);
  await screen.rerender(<Row reveal={{ itemId: 'fr' }} />);
  expect(scroll).toHaveBeenCalledTimes(2);
  scroll.mockRestore();
});
