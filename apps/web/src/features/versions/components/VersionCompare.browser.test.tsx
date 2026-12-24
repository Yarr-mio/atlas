import type { DocItem } from '@polaris/schema';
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
import { VersionListDialog } from '@/features/versions/components/VersionListDialog';
import { useVersionStatus } from '@/features/versions/hooks/use-version-status';
import { wsKeys } from '@/shared/query/keys';
import { createQueryClient } from '@/shared/query/query-client';
import {
  type FakeVersions,
  fakeVersions,
  replyVersions,
} from '@/shared/testing/fake-versions';
import { HttpMethod, stubApi } from '@/shared/testing/stub-api';

const WS = 'polaris';
const DOC_ID = '0192f0a0-0000-7000-8000-000000000003';
const FR_1 = '0192f0a0-0000-7000-8000-0000000000f1';
const FR_2 = '0192f0a0-0000-7000-8000-0000000000f2';
const COMPARE = '버전 비교';
const NOTES = { changeSummary: 'FR 수정', changeReason: '검토 반영' };

function fr(pos: string, code: string, title: string, detail = ''): DocItem {
  return { pos, type: 'prd_requirement', code, title, detail };
}

function Harness() {
  const status = useVersionStatus(DOC_ID);
  if (!status) {
    return null;
  }
  return (
    <VersionListDialog
      documentId={DOC_ID}
      documentName="PRD"
      request={undefined}
      status={status}
      onClose={() => {}}
      onNewVersion={() => {}}
    />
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

function tag(label: string, notes = {}) {
  replyVersions(server, {
    method: HttpMethod.Post,
    path: `/documents/${DOC_ID}/versions`,
    body: { label, ...notes },
  });
}

/** v1.0.0(FR-01) → FR-01 고침 · FR-02 추가 → v1.1.0 */
function twoTags() {
  server.content.items = { [FR_1]: fr('a0', 'FR-01', '공고 저장') };
  tag('1.0.0');
  server.content.items = {
    [FR_1]: fr('a0', 'FR-01', '공고 보관'),
    [FR_2]: fr('a1', 'FR-02', '저장 취소'),
  };
  tag('1.1.0', NOTES);
}

beforeEach(() => {
  server = fakeVersions();
  client = createQueryClient();
  stubApi((call) => replyVersions(server, call) ?? { status: 404 });
});

type Screen = Awaited<ReturnType<typeof renderHarness>>;

const compareDialog = (screen: Screen) =>
  screen.getByRole('dialog', { name: COMPARE });

describe('버전 비교 (C15-2 · W09-03)', () => {
  it('행의 `비교`는 직전 태그 → 이 태그의 변경 1 · 추가 1을 칸 단위로 보인다', async () => {
    twoTags();
    const screen = await renderHarness();
    const rows = screen.getByRole('list', { name: '버전 목록' });
    await expect
      .element(rows.getByRole('button', { name: 'v1.1.0 비교' }))
      .toBeVisible();
    expect(
      rows.getByRole('button', { name: 'v1.0.0 비교' }).query(),
    ).toBeNull();

    await rows.getByRole('button', { name: 'v1.1.0 비교' }).click();
    const dialog = compareDialog(screen);
    await expect
      .element(dialog.getByRole('combobox', { name: '이전 버전' }))
      .toHaveTextContent('v1.0.0');
    await expect
      .element(dialog.getByRole('combobox', { name: '이후 버전' }))
      .toHaveTextContent('v1.1.0');
    const filter = dialog.getByRole('group', { name: '바뀐 곳 거르기' });
    await expect
      .element(filter.getByRole('button', { name: '전체 2' }))
      .toHaveAttribute('aria-pressed', 'true');
    await expect
      .element(filter.getByRole('button', { name: '변경 1' }))
      .toBeVisible();
    await expect
      .element(filter.getByRole('button', { name: '추가 1' }))
      .toBeVisible();
    await expect
      .element(filter.getByRole('button', { name: '삭제 0' }))
      .toBeDisabled();

    const updated = dialog.getByRole('listitem', {
      name: '변경 FR-01 · 공고 보관',
    });
    const title = updated.getByRole('listitem', { name: '기능' });
    await expect.element(title.getByText('공고 저장')).toBeVisible();
    await expect.element(title.getByText('공고 보관')).toBeVisible();
    await expect
      .element(dialog.getByRole('listitem', { name: '추가 FR-02 · 저장 취소' }))
      .toBeVisible();

    await filter.getByRole('button', { name: '추가 1' }).click();
    expect(
      dialog.getByRole('listitem', { name: '변경 FR-01 · 공고 보관' }).query(),
    ).toBeNull();

    await dialog
      .getByRole('button', { name: '버전 목록으로 돌아가기' })
      .click();
    expect(compareDialog(screen).query()).toBeNull();
  });

  it('`지금과 비교`는 변경 중일 때만 보이고 현재 버전 뒤 변경을 보인다', async () => {
    twoTags();
    const screen = await renderHarness();
    await expect
      .element(screen.getByRole('button', { name: 'v1.1.0 비교' }))
      .toBeVisible();
    expect(
      screen.getByRole('button', { name: '지금과 비교' }).query(),
    ).toBeNull();

    server.content.items = {
      [FR_1]: fr('a0', 'FR-01', '공고 보관'),
      [FR_2]: fr('a1', 'FR-02', '저장 취소', '목록에서 뺀다'),
    };
    server.changing = true;
    await client.invalidateQueries({ queryKey: wsKeys.versions(WS, DOC_ID) });
    await screen.getByRole('button', { name: '지금과 비교' }).click();

    const dialog = compareDialog(screen);
    await expect
      .element(dialog.getByRole('combobox', { name: '이후 버전' }))
      .toHaveTextContent('지금 · v1.1.0에서 변경 중');
    const detail = dialog
      .getByRole('listitem', { name: '변경 FR-02 · 저장 취소' })
      .getByRole('listitem', { name: '상세 요구사항' });
    await expect.element(detail.getByText('없음')).toBeVisible();
    await expect.element(detail.getByText('목록에서 뺀다')).toBeVisible();
    await expect
      .element(dialog.getByRole('button', { name: '전체 1' }))
      .toBeVisible();

    await dialog.getByRole('combobox', { name: '이전 버전' }).click();
    await screen.getByRole('option', { name: 'v1.0.0' }).click();
    await expect
      .element(dialog.getByRole('button', { name: '전체 2' }))
      .toBeVisible();
    await expect
      .element(dialog.getByRole('listitem', { name: '추가 FR-02 · 저장 취소' }))
      .toBeVisible();
  });

  it('머리 `이 버전으로 복원`은 "이후"가 현재 아닌 태그일 때만 보이고, 승인 배지가 있는 복원 창을 연다(D8 · D9)', async () => {
    twoTags();
    const [older] = server.versions;
    if (older) {
      older.approval = {
        approvedBy: server.user,
        approvedAt: new Date().toISOString(),
        revokedBy: null,
        revokedAt: null,
        revokeReason: null,
      };
    }
    const screen = await renderHarness();
    await screen.getByRole('button', { name: 'v1.1.0 비교' }).click();
    const dialog = compareDialog(screen);
    await expect
      .element(dialog.getByRole('combobox', { name: '이후 버전' }))
      .toHaveTextContent('v1.1.0');
    expect(dialog.getByRole('button', { name: /복원$/ }).query()).toBeNull();

    await dialog.getByRole('combobox', { name: '이후 버전' }).click();
    await screen.getByRole('option', { name: 'v1.0.0' }).click();
    await dialog.getByRole('button', { name: 'v1.0.0으로 복원' }).click();

    const confirm = screen.getByRole('dialog', {
      name: 'v1.0.0으로 복원할까요?',
    });
    await expect.element(confirm.getByText('승인됨')).toBeVisible();
    await confirm.getByRole('button', { name: '취소' }).click();

    await dialog.getByRole('combobox', { name: '이후 버전' }).click();
    await screen.getByRole('option', { name: /^지금/ }).click();
    await expect
      .element(dialog.getByRole('combobox', { name: '이후 버전' }))
      .toHaveTextContent('지금 · v1.1.0에서 변경 중');
    expect(dialog.getByRole('button', { name: /복원$/ }).query()).toBeNull();
  });
});
