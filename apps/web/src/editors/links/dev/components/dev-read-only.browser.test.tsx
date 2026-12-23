import { linkItems } from '@polaris/doc-model';
import { QueryClientProvider } from '@tanstack/react-query';
import { beforeEach, describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-react';
import { ItemLinks } from '@/editors/links/components/ItemLinks';
import { DevLinksProvider } from '@/editors/links/dev/components/DevLinksProvider';
import { DevSection } from '@/editors/links/dev/components/DevSection';
import {
  type LinkScope,
  LinkScopeProvider,
} from '@/editors/links/hooks/link-scope';
import {
  DOC,
  FR_1,
  type HubIds,
  seedStores,
  store,
} from '@/editors/links/testing/planning-hub';
import { stubPlanningHub } from '@/editors/links/testing/planning-hub-api';
import {
  devHub,
  type DevHubDocs,
  devLink,
  MEMBERS_FAKE,
  resetDevHub,
} from '@/editors/links/testing/planning-hub-dev';
import { createQueryClient } from '@/shared/query/query-client';
import type { UndoOrigin } from '@/shared/undo';

const DOC_TITLE = '공고 저장 API 명세';
const [OWNER] = MEMBERS_FAKE;
const UNDO_ORIGIN = {} as UndoOrigin;

let ids: HubIds;
let docs: DevHubDocs;

beforeEach(() => {
  ids = seedStores();
  docs = resetDevHub();
  stubPlanningHub(null);
  devHub.assignees.set(FR_1, { id: OWNER.userId, name: OWNER.name });
  devHub.assignees.set(ids.detail, { id: OWNER.userId, name: OWNER.name });
  linkItems(store('prd'), {
    source: FR_1,
    targetDocument: DOC.policy,
    targetItem: ids.policyRow,
  });
  linkItems(store('prd'), devLink(FR_1, docs.inProgress));
  linkItems(store('screens'), devLink(ids.detail, docs.inProgress));
});

function readOnlyScope(documentId: string): LinkScope {
  return {
    ws: 'polaris',
    projectKey: 'ATLAS',
    projectId: null,
    documentId,
    hrefOf: () => '#',
    open: () => undefined,
    readOnly: true,
  };
}

describe('읽기 전용이면 개발 담당 · 연결을 보기만 한다 (CD-3)', () => {
  it('FR 연결 패널: 담당 · 문서는 보이고 `변경` · × · `연결 추가`가 없다', async () => {
    const doc = store('prd');
    const screen = await render(
      <QueryClientProvider client={createQueryClient()}>
        <LinkScopeProvider value={readOnlyScope(DOC.prd)}>
          <DevLinksProvider doc={doc}>
            <ItemLinks
              doc={doc}
              source={FR_1}
              undoOrigin={UNDO_ORIGIN}
              withDev
            />
          </DevLinksProvider>
        </LinkScopeProvider>
      </QueryClientProvider>,
    );
    await expect.element(screen.getByText(OWNER.name)).toBeVisible();
    await expect
      .element(screen.getByRole('link', { name: DOC_TITLE }))
      .toBeVisible();
    await expect
      .element(screen.getByRole('link', { name: 'P-1 · 회원 보관' }))
      .toBeVisible();
    expect(screen.getByRole('button').elements()).toEqual([]);
  });

  it('화면 개발 절: 담당 · 문서는 보이고 버튼이 없다', async () => {
    const screen = await render(
      <QueryClientProvider client={createQueryClient()}>
        <LinkScopeProvider value={readOnlyScope(DOC.screens)}>
          <DevLinksProvider doc={store('screens')}>
            <DevSection
              doc={store('screens')}
              itemKey={ids.detail}
              undoOrigin={UNDO_ORIGIN}
            />
          </DevLinksProvider>
        </LinkScopeProvider>
      </QueryClientProvider>,
    );
    await expect.element(screen.getByText('담당 1 · 문서 1')).toBeVisible();
    await expect
      .element(screen.getByRole('link', { name: DOC_TITLE }))
      .toBeVisible();
    expect(screen.getByRole('button').elements()).toEqual([]);
  });
});
