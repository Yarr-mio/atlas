import type { PresenceUser } from '@polaris/schema';
import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-react';
import { PresenceAvatars } from '@/features/document-presence';

function user(name: string): PresenceUser {
  return { id: crypto.randomUUID(), name, color: 'green' };
}

describe('PresenceAvatars (C-13)', () => {
  it('함께 보는 팀원 수를 알리고 세 명까지 보인 뒤 +N', async () => {
    const others = ['지은', '준호', '서연', '하늘'].map(user);
    const screen = await render(<PresenceAvatars others={others} />);
    const group = screen.getByRole('group', { name: '함께 보는 팀원 4' });
    await expect.element(group).toBeVisible();
    expect(group.getByRole('img').elements()).toHaveLength(3);
    expect(group.element().textContent).toMatch(/\+1$/);
  });

  it('다른 사람이 없으면 그리지 않는다', async () => {
    const screen = await render(<PresenceAvatars others={[]} />);
    expect(screen.container.textContent).toBe('');
  });
});
