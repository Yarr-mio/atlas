import { describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { PresenceAvatars } from '@/features/document-presence';
import type { PresencePeer } from '@/shared/collab';

const PANEL = '지금 보고 있는 사람';

function user(name: string, editing = false): PresencePeer {
  return { id: crypto.randomUUID(), name, color: 'green', editing };
}

describe('PresenceAvatars (C-13 · I04)', () => {
  it('함께 보는 팀원 수를 알리고 세 명까지 보인 뒤 +N', async () => {
    const others = ['지은', '준호', '서연', '하늘'].map((name) => user(name));
    const screen = await render(<PresenceAvatars others={others} />);
    const trigger = screen.getByRole('button', { name: '함께 보는 팀원 4' });
    await expect.element(trigger).toBeVisible();
    expect(trigger.element().querySelectorAll('[role="img"]')).toHaveLength(3);
    expect(trigger.element().textContent).toMatch(/\+1$/);
  });

  it('누르면 사람마다 한 줄씩 편집 중 / 보는 중을 보이고, Esc로 닫힌다', async () => {
    const others = [user('지은', true), user('준호'), user('서연')];
    const screen = await render(<PresenceAvatars others={others} />);
    const trigger = screen.getByRole('button', { name: '함께 보는 팀원 3' });

    await trigger.click();
    const panel = screen.getByRole('dialog', { name: PANEL });
    await expect.element(panel).toBeVisible();
    await expect.element(trigger).toHaveAttribute('aria-expanded', 'true');
    const rows = panel.getByRole('listitem');
    expect(rows.all()).toHaveLength(others.length);
    expect(rows.nth(0).element().textContent).toBe('지지은편집 중');
    expect(rows.nth(1).element().textContent).toBe('준준호보는 중');

    await userEvent.keyboard('{Escape}');
    await expect.element(trigger).toHaveAttribute('aria-expanded', 'false');
    expect(panel.query()).toBeNull();
  });

  it('키보드 Enter로도 열린다', async () => {
    const screen = await render(<PresenceAvatars others={[user('지은')]} />);
    const trigger = screen.getByRole('button', { name: '함께 보는 팀원 1' });
    trigger.element().focus();
    await userEvent.keyboard('{Enter}');
    await expect
      .element(screen.getByRole('dialog', { name: PANEL }))
      .toBeVisible();
  });

  it('다른 사람이 없으면 그리지 않는다', async () => {
    const screen = await render(<PresenceAvatars others={[]} />);
    expect(screen.container.textContent).toBe('');
  });
});
