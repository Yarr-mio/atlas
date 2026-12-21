import { QueryClientProvider, type QueryClient } from '@tanstack/react-query';
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
} from '@tanstack/react-router';
import { useEffect, useState } from 'react';
import { render } from 'vitest-browser-react';
import { DocHeader } from '@/features/planning-document/components/DocHeader';
import {
  useVersionDialogs,
  useVersionStatus,
  VersionDialogs,
} from '@/features/versions';

export const WS = 'polaris';
export const DOC_ID = '0192f0a0-0000-7000-8000-000000000003';

/** 저장 지연(저장되지 않은 편집)을 테스트가 바꾼다 */
export const editing = { setUnsaved: (_unsaved: boolean) => {} };

/** 기획 문서 화면(PlanningDocumentPage)처럼 머리와 버전 창을 잇는다 */
function Harness() {
  const status = useVersionStatus(DOC_ID);
  const dialogs = useVersionDialogs();
  const [unsaved, setUnsaved] = useState(false);
  useEffect(() => {
    editing.setUnsaved = setUnsaved;
  }, []);
  return (
    <>
      <DocHeader
        kind="prd"
        version={status}
        onNewVersion={dialogs.openTag}
        onOpenVersions={dialogs.openList}
      />
      <VersionDialogs
        documentId={DOC_ID}
        documentName="PRD"
        status={status}
        unsaved={unsaved}
        dialogs={dialogs}
      />
    </>
  );
}

export function renderVersionHarness(client: QueryClient) {
  const root = createRootRoute();
  const page = createRoute({
    getParentRoute: () => root,
    path: '/w/$ws/p/$projectKey',
    component: Harness,
  });
  const router = createRouter({
    routeTree: root.addChildren([page]),
    history: createMemoryHistory({ initialEntries: [`/w/${WS}/p/ATLAS`] }),
  });
  return render(
    <QueryClientProvider client={client}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
}

export type HarnessScreen = Awaited<ReturnType<typeof renderVersionHarness>>;

export const dialogNamed = (screen: HarnessScreen, name: string) =>
  screen.getByRole('dialog', { name });

export async function openList(screen: HarnessScreen) {
  await screen.getByRole('button', { name: '문서 더보기' }).click();
  await screen.getByRole('menuitem', { name: '버전' }).click();
  return dialogNamed(screen, '버전');
}
