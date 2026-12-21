import type { PlanningKind } from '@polaris/schema';
import { QueryClientProvider } from '@tanstack/react-query';
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
} from '@tanstack/react-router';
import { useEffect } from 'react';
import { expect, inject, vi } from 'vitest';
import { render } from 'vitest-browser-react';
import type * as Y from 'yjs';
import { PlanningDocumentPage } from '@/features/planning-document/components/PlanningDocumentPage';
import { API_BASE } from '@/shared/api-client';
import { CollabAwarenessProvider, useCollabDocument } from '@/shared/collab';
import { createQueryClient } from '@/shared/query/query-client';
import type { ApiCall, ApiReply } from '@/shared/testing/stub-api';

const OK = 200;

/** 앱 화면 크기(머리 + 본문) */
const BOX = { width: 1200, height: 800 };

interface PageProps {
  kind: PlanningKind;
  documentId: string;
  onSynced: (doc: Y.Doc) => void;
}

/** 실제 문서 화면처럼 Hocuspocus로 연 문서를 기획 문서 화면(머리 · 편집기)에 붙인다 */
function Page({ kind, documentId, onSynced }: PageProps) {
  const { doc, connection, awareness } = useCollabDocument(
    documentId,
    inject('collabUrl'),
  );
  useEffect(() => {
    if (connection.synced) {
      onSynced(doc);
    }
  }, [connection.synced, doc, onSynced]);
  return (
    <div style={BOX}>
      <CollabAwarenessProvider value={awareness}>
        <PlanningDocumentPage
          kind={kind}
          documentId={documentId}
          doc={doc}
          connection={connection}
        />
      </CollabAwarenessProvider>
    </div>
  );
}

/**
 * /api 호출만 handler로 답하고, 나머지(글꼴 · 임시 파일 주소 등 그림으로 담을 때 읽는 것)는 그대로 받는다.
 * 공용 stubApi는 모든 fetch를 막아 내보내기가 글꼴 · 이미지를 못 읽는다
 */
export function stubApiOnly(handler: (call: ApiCall) => ApiReply) {
  const original = globalThis.fetch.bind(globalThis);
  const apiOrigin = new URL(API_BASE, window.location.origin).href;
  vi.spyOn(globalThis, 'fetch').mockImplementation((input, init) => {
    const raw = input instanceof Request ? input.url : String(input);
    const url = new URL(raw, window.location.origin);
    if (!url.href.startsWith(apiOrigin)) {
      return original(input, init);
    }
    const reply = handler({
      method: init?.method ?? 'GET',
      path: decodeURIComponent(url.pathname.slice(API_BASE.length)),
      body: undefined,
    });
    return Promise.resolve(
      new Response(JSON.stringify(reply.body ?? {}), {
        status: reply.status ?? OK,
        headers: { 'content-type': 'application/json' },
      }),
    );
  });
}

/** 기획 문서 화면을 `/w/acme/p/ATLAS`에서 띄우고, 동기화된 문서에 seed로 내용을 넣는다 */
export async function renderPlanningPage<T>(
  kind: PlanningKind,
  seed: (doc: Y.Doc) => T,
) {
  const opened: { doc?: Y.Doc } = {};
  const documentId = crypto.randomUUID();
  const root = createRootRoute();
  const page = createRoute({
    getParentRoute: () => root,
    path: '/w/$ws/p/$projectKey',
    component: () => (
      <Page
        kind={kind}
        documentId={documentId}
        onSynced={(doc) => (opened.doc = doc)}
      />
    ),
  });
  const router = createRouter({
    routeTree: root.addChildren([page]),
    history: createMemoryHistory({ initialEntries: ['/w/acme/p/ATLAS'] }),
  });
  const screen = await render(
    <QueryClientProvider client={createQueryClient()}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  await expect.poll(() => opened.doc).toBeDefined();
  const doc = opened.doc!;
  return { screen, doc, seeded: seed(doc) };
}
