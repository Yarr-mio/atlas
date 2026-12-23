import { devDocTarget } from '@polaris/doc-model';
import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-react';
import { DevDocName } from '@/editors/links/dev/components/DevDocName';
import {
  type DevDocRowView,
  DevDocRowState,
} from '@/editors/links/dev/lib/dev-doc-rows';

const DEV_DOC = 'dev-doc';

const row = (state: DevDocRowState, title: string): DevDocRowView => ({
  link: { id: 'link', source: 'fr', kind: 'trace', ...devDocTarget(DEV_DOC) },
  devDocId: DEV_DOC,
  state,
  title,
  path: '',
  status: null,
});

describe('개발 문서 × 이름', () => {
  it.each([
    [DevDocRowState.Loading, '', '불러오는 중인 개발 문서 연결 해제'],
    [DevDocRowState.Deleted, '', '대상 삭제됨 연결 해제'],
    [DevDocRowState.Deleted, 'API 명세', 'API 명세 연결 해제'],
  ])('%s · 제목 "%s" → "%s"', async (state, title, name) => {
    const screen = await render(
      <DevDocName row={row(state, title)} onUnlink={() => undefined} />,
    );
    await expect.element(screen.getByRole('button')).toHaveAccessibleName(name);
  });
});
