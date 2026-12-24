import { addErdTable, ensureSchemaVersion } from '@polaris/doc-model';
import { DevDocKind } from '@polaris/schema';
import { QueryClientProvider } from '@tanstack/react-query';
import {
  createMemoryHistory,
  createRootRoute,
  createRouter,
  RouterProvider,
} from '@tanstack/react-router';
import { useEffect, useState } from 'react';
import { afterEach, describe, expect, inject, it, vi } from 'vitest';
import { render } from 'vitest-browser-react';
import type * as Y from 'yjs';
import { ErdTableLink } from '@/features/dev-docs/common/api-spec/components/ErdTableLink';
import { useCollabDocument } from '@/shared/collab';
import { createQueryClient } from '@/shared/query/query-client';
import { fakeCommonDocs, replyDevDocs } from '@/shared/testing/fake-dev-docs';
import { stubApi } from '@/shared/testing/stub-api';

const RECT = { x: 0, y: 0 };
const ERD_BODY = crypto.randomUUID();
const PARAMS = { ws: 'polaris', projectKey: 'ATLAS' };

/** 팀원이 열어 둔 ERD 문서 */
function ErdPeer({ onSynced }: { onSynced: (doc: Y.Doc) => void }) {
  const { doc, connection } = useCollabDocument(ERD_BODY, inject('collabUrl'));
  const { synced } = connection;
  useEffect(() => {
    if (synced) {
      onSynced(doc);
    }
  }, [synced, doc, onSynced]);
  return null;
}

function stubErd(): string {
  const common = fakeCommonDocs();
  const erd = common.find(({ kind }) => kind === DevDocKind.enum.erd)!;
  const store = { repositories: [], common, branches: [] };
  stubApi((call) => {
    const reply = replyDevDocs(store, call);
    if (!reply) {
      return { status: 404, body: {} };
    }
    const documents = { human: null, agent: null, structured: ERD_BODY };
    return call.path.endsWith(erd.id)
      ? { body: { ...(reply.body as object), documents } }
      : reply;
  });
  return erd.id;
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('공용 스키마와 ERD 테이블 잇기(D12-2)', () => {
  it('프로젝트의 ERD 테이블을 골라 잇고, 칩으로 그 테이블을 열고, 끊는다', async () => {
    const erdDocId = stubErd();
    const chosen = vi.fn();
    let erd: Y.Doc | undefined;
    const synced = (doc: Y.Doc) => {
      erd = doc;
    };
    function Host() {
      const [tableId, setTableId] = useState<string | null>(null);
      return (
        <>
          <ErdPeer onSynced={synced} />
          <ErdTableLink
            {...PARAMS}
            collabUrl={inject('collabUrl')}
            tableId={tableId}
            onChange={(id) => {
              chosen(id);
              setTableId(id);
            }}
          />
        </>
      );
    }
    const router = createRouter({
      routeTree: createRootRoute({ component: Host }),
      history: createMemoryHistory(),
    });
    const screen = await render(
      <QueryClientProvider client={createQueryClient()}>
        <RouterProvider router={router} />
      </QueryClientProvider>,
    );
    await expect.poll(() => erd).toBeDefined();
    ensureSchemaVersion(erd!);
    const added = addErdTable(erd!, { name: 'saved_posting' }, RECT);

    const select = screen.getByRole('combobox', { name: 'ERD 테이블' });
    await select.click();
    await screen.getByRole('option', { name: 'saved_posting' }).click();
    expect(chosen).toHaveBeenLastCalledWith(added.ok && added.id);
    await expect
      .element(screen.getByRole('link', { name: '테이블 saved_posting' }))
      .toHaveAttribute(
        'href',
        `/w/polaris/p/ATLAS/docs/${erdDocId}?heading=saved_posting`,
      );

    await select.click();
    await screen.getByRole('option', { name: '연결 안 함' }).click();
    expect(chosen).toHaveBeenLastCalledWith(null);
  });
});
