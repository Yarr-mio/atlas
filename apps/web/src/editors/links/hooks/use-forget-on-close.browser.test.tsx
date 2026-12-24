import { StrictMode } from 'react';
import { expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-react';
import { LinkSource } from '@/editors/links/components/LinkSource';
import { LinkScopeProvider } from '@/editors/links/hooks/link-scope';

const SCOPE = {
  ws: 'polaris',
  projectKey: 'ATLAS',
  projectId: null,
  documentId: 'prd',
  hrefOf: () => '',
  open: () => undefined,
};

it('StrictMode에서도 여는 것만으로는 알리지 않고, 바뀌거나 닫힐 때 그 항목을 한 번 알린다', async () => {
  const forget = vi.fn();
  const scope = { ...SCOPE, forget };
  const panel = (itemId: string | null) => (
    <StrictMode>
      <LinkScopeProvider value={scope}>
        {itemId && <LinkSource itemId={itemId}>{itemId}</LinkSource>}
      </LinkScopeProvider>
    </StrictMode>
  );
  const screen = await render(panel('fr-1'));
  await expect.element(screen.getByText('fr-1')).toBeVisible();
  expect(forget).not.toHaveBeenCalled();

  await screen.rerender(panel('fr-2'));
  await expect.poll(() => forget.mock.calls).toEqual([['fr-1']]);
  await screen.rerender(panel(null));
  await expect.poll(() => forget.mock.calls).toEqual([['fr-1'], ['fr-2']]);
});
