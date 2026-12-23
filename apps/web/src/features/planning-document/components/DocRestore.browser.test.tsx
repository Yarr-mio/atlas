import type { VersionItem } from '@polaris/schema';
import { QueryClientProvider, type QueryClient } from '@tanstack/react-query';
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
} from '@tanstack/react-router';
import { beforeEach, describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-react';
import { DocHeader } from '@/features/planning-document/components/DocHeader';
import {
  useVersionDialogs,
  useVersionStatus,
  VersionDialogs,
} from '@/features/versions';
import { wsKeys } from '@/shared/query/keys';
import { createQueryClient } from '@/shared/query/query-client';
import {
  type FakeVersions,
  fakeVersions,
  replyVersions,
} from '@/shared/testing/fake-versions';
import { HttpMethod, stubApi } from '@/shared/testing/stub-api';

const WS = 'polaris';
const DOC_ID = '0192f0a0-0000-7000-8000-000000000004';
const OLDER = '1.0.2';
const NEWER = '1.0.3';
const REASON = '출시 범위를 v1.0.2로 되돌림';
const WARNING =
  '태그를 달지 않은 변경은 사라집니다. 남기려면 먼저 새 버전을 다세요';

function Harness() {
  const status = useVersionStatus(DOC_ID);
  const dialogs = useVersionDialogs();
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
        unsaved={false}
        dialogs={dialogs}
      />
    </>
  );
}

let server: FakeVersions;
let client: QueryClient;

function renderHarness() {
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

function versionOf(label: string, current: boolean): VersionItem {
  return {
    id: crypto.randomUUID(),
    label,
    current,
    createdAt: new Date().toISOString(),
    createdBy: server.user,
    changeSummary: 'FR-02 추가',
    changeReason: '가입 흐름 보완',
    noteEditedBy: null,
    noteEditedAt: null,
    approval: null,
    notices: [],
  };
}

/** 문서를 고쳐 저장한 뒤 저장 SSE가 버전 상태를 다시 읽게 한 것과 같다 */
async function editAndSave() {
  server.changing = true;
  await client.invalidateQueries({ queryKey: wsKeys.versions(WS, DOC_ID) });
}

type Screen = Awaited<ReturnType<typeof renderHarness>>;

async function openList(screen: Screen) {
  await screen.getByRole('button', { name: '문서 더보기' }).click();
  await screen.getByRole('menuitem', { name: '버전' }).click();
  return screen.getByRole('dialog', { name: '버전' });
}

beforeEach(() => {
  server = fakeVersions({
    changing: true,
  });
  server.versions.push(versionOf(OLDER, false), versionOf(NEWER, true));
  client = createQueryClient();
});

describe('버전 복원 (C15-3 · W09-04)', () => {
  it('변경 중에 v1.0.2로 복원하면 경고 뒤 v1.0.2가 현재가 되고, 고친 뒤 제안은 1.0.4부터다(AC-CD-10 · 11)', async () => {
    const calls = stubApi(
      (call) => replyVersions(server, call) ?? { status: 404 },
    );
    const screen = await renderHarness();
    await expect
      .element(screen.getByText('v1.0.3에서 변경 중', { exact: true }))
      .toBeVisible();

    const list = await openList(screen);
    const rows = list.getByRole('listitem');
    await expect.element(rows.nth(0)).toHaveAccessibleName('v1.0.3');
    expect(
      rows.nth(0).getByRole('button', { name: /복원$/ }).query(),
    ).toBeNull();
    await rows.nth(1).getByRole('button', { name: 'v1.0.2로 복원' }).click();

    const confirm = screen.getByRole('dialog', {
      name: 'v1.0.2로 복원할까요?',
    });
    await expect.element(confirm.getByText(WARNING)).toBeVisible();
    await expect
      .element(confirm.getByText('v1.0.3 태그는 목록에 그대로 남음'))
      .toBeVisible();
    expect(confirm.getByText('알림 받을 사람').query()).toBeNull();
    await confirm.getByLabelText('복원 사유 (선택)').fill(REASON);
    await confirm.getByRole('button', { name: '복원', exact: true }).click();

    await expect
      .poll(() =>
        screen.getByRole('dialog', { name: 'v1.0.2로 복원할까요?' }).query(),
      )
      .toBeNull();
    await expect.element(list.getByText('v1.0.2 · 변경 없음')).toBeVisible();
    const restoreCall = calls.find(
      (call) =>
        call.method === HttpMethod.Post && call.path.endsWith('/restore'),
    );
    expect(restoreCall?.path).toContain(
      `/versions/${server.versions[0]?.id}/restore`,
    );
    expect(restoreCall?.body).toEqual({ reason: REASON });
    await expect.element(rows.nth(0)).toHaveAccessibleName('v1.0.3');
    await expect.element(rows.nth(1)).toHaveAccessibleName('v1.0.2');
    await expect.element(rows.nth(1).getByText('현재')).toBeVisible();
    expect(rows.nth(0).getByText('현재').query()).toBeNull();
    await expect
      .element(rows.nth(0).getByRole('button', { name: 'v1.0.3으로 복원' }))
      .toBeVisible();

    await editAndSave();
    await expect
      .element(list.getByText('v1.0.2에서 변경 중', { exact: true }))
      .toBeVisible();
    await list.getByRole('button', { name: '새 버전' }).click();
    const suggestions = screen
      .getByRole('dialog', { name: '새 버전' })
      .getByRole('group', { name: '제안 번호' });
    await expect
      .element(suggestions.getByRole('button', { name: '1.0.4', exact: true }))
      .toBeVisible();
    expect(
      suggestions.getByRole('button', { name: '1.0.3', exact: true }).query(),
    ).toBeNull();
  });

  it('변경이 없으면 경고 없이 묻고, 취소하면 아무것도 바꾸지 않는다', async () => {
    server.changing = false;
    const calls = stubApi(
      (call) => replyVersions(server, call) ?? { status: 404 },
    );
    const screen = await renderHarness();
    const list = await openList(screen);
    await list.getByRole('button', { name: 'v1.0.2로 복원' }).click();
    const confirm = screen.getByRole('dialog', {
      name: 'v1.0.2로 복원할까요?',
    });
    await expect
      .element(confirm.getByText('v1.0.3 태그는 목록에 그대로 남음'))
      .toBeVisible();
    expect(confirm.getByText(WARNING).query()).toBeNull();

    await confirm.getByRole('button', { name: '취소' }).click();
    expect(
      screen.getByRole('dialog', { name: 'v1.0.2로 복원할까요?' }).query(),
    ).toBeNull();
    expect(calls.some((call) => call.path.endsWith('/restore'))).toBe(false);
  });
});
