import { HocuspocusProvider } from '@hocuspocus/provider';
import {
  defaultQaTcContent,
  projectQaTc,
  qaTcDocFromContent,
} from '@polaris/doc-model';
import { qaTcCollabName } from '@polaris/schema';
import { expect, inject, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { QaTcEditor } from '@/features/qa/components/QaTcEditor';

async function setup(readOnly: boolean, blocker = false) {
  const qaCaseId = crypto.randomUUID();
  const content = defaultQaTcContent();
  if (blocker) {
    content.sheets[0]!.rows[0]!.blocker = true;
  }
  const doc = qaTcDocFromContent(content);
  const provider = new HocuspocusProvider({
    url: inject('collabUrl'),
    name: qaTcCollabName(qaCaseId),
    document: doc,
  });
  const screen = await render(
    <QaTcEditor
      qaCaseId={qaCaseId}
      readOnly={readOnly}
      collabUrl={inject('collabUrl')}
    />,
  );
  const saved = () =>
    projectQaTc(doc).sheets[0]!.rows.map((row) => row.blocker === true);
  return { screen, provider, saved };
}

it('배포 차단 칸을 눌러 켜고 키보드로 끄며 다른 행은 그대로다', async () => {
  const { screen, provider, saved } = await setup(false);
  await expect
    .element(screen.getByText('배포 차단', { exact: true }))
    .toBeVisible();
  const toggle = screen.getByRole('button', { name: '2행 배포 차단' });
  await expect.element(toggle).toHaveAttribute('aria-pressed', 'false');
  await toggle.click();
  await expect.element(toggle).toHaveAttribute('aria-pressed', 'true');
  await expect.element(toggle).toHaveTextContent('차단');
  await expect.poll(saved).toEqual([false, true, false, false, false]);

  await userEvent.keyboard('{Enter}');
  await expect.element(toggle).toHaveAttribute('aria-pressed', 'false');
  await expect.poll(saved).toEqual([false, false, false, false, false]);
  provider.destroy();
});

it('읽기 전용이면 표시만 보이고 바꿀 수 없다', async () => {
  const { screen, provider } = await setup(true, true);
  await expect.element(screen.getByText('차단', { exact: true })).toBeVisible();
  await expect
    .element(screen.getByRole('button', { name: '1행 배포 차단' }))
    .not.toBeInTheDocument();
  provider.destroy();
});
