import { QueryClientProvider, type QueryClient } from '@tanstack/react-query';
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
} from '@tanstack/react-router';
import { expect } from 'vitest';
import { render } from 'vitest-browser-react';
import { VersionDialogs } from '@/features/versions/components/VersionDialogs';
import { useVersionDialogs } from '@/features/versions/hooks/use-version-dialogs';
import { useVersionStatus } from '@/features/versions/hooks/use-version-status';
import {
  type FakeVersions,
  fakeVersions,
  replyVersions,
} from '@/shared/testing/fake-versions';
import { HttpMethod } from '@/shared/testing/stub-api';

export const WS = 'polaris';
export const DOC_ID = '0192f0a0-0000-7000-8000-000000000003';
const NOTES = { changeSummary: 'FR-01 수정', changeReason: '검토 반영' };

/** v1.0.0 → v1.1.0(현재) 뒤 고친 문서 */
export function changedVersions(): FakeVersions {
  const versions = fakeVersions();
  for (const label of ['1.0.0', '1.1.0']) {
    replyVersions(versions, {
      method: HttpMethod.Post,
      path: `/documents/${DOC_ID}/versions`,
      body: { label, ...NOTES },
    });
  }
  versions.changing = true;
  return versions;
}

export const versionId = (versions: FakeVersions, label: string) =>
  versions.versions.find((version) => version.label === label)?.id ?? '';

function Harness() {
  const status = useVersionStatus(DOC_ID);
  const dialogs = useVersionDialogs();
  return (
    <>
      <button type="button" onClick={dialogs.openList}>
        목록 열기
      </button>
      <VersionDialogs
        documentId={DOC_ID}
        documentName="PRD"
        status={status}
        unsaved={false}
        dialogs={dialogs}
      />
    </>
  );
}

/** 버전 목록 창(C13)을 연 화면 */
export async function openVersionList(client: QueryClient) {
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
  const screen = await render(
    <QueryClientProvider client={client}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  await screen.getByRole('button', { name: '목록 열기' }).click();
  const list = screen.getByRole('dialog', { name: '버전', exact: true });
  await expect.element(list.getByText('v1.1.0', { exact: true })).toBeVisible();
  return { screen, list };
}
