import { PrdNodeType, type QaIncidentNode } from '@polaris/schema';
import { expect, it } from 'vitest';
import { render } from 'vitest-browser-react';
import { QaIncidentBlocks } from '@/features/qa/components/QaIncidentBlocks';

it('읽기 전용 본문의 웹 주소는 새 탭으로 여는 링크다', async () => {
  const nodes: QaIncidentNode[] = [
    {
      type: PrdNodeType.enum.paragraph,
      content: [{ type: 'text', text: '티켓 https://a.dev/1, 확인' }],
    },
  ];
  const screen = await render(
    <QaIncidentBlocks nodes={nodes} resolveUrl={() => Promise.resolve('')} />,
  );
  const link = screen.getByRole('link', { name: 'https://a.dev/1' });
  await expect.element(link).toHaveAttribute('href', 'https://a.dev/1');
  await expect.element(link).toHaveAttribute('target', '_blank');
  await expect
    .element(screen.getByText('티켓 https://a.dev/1, 확인'))
    .toBeVisible();
});
