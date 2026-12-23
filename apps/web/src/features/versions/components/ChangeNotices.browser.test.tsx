import {
  SSE_EVENT_NAME,
  SseEntity,
  type SseEvent,
  SseOp,
} from '@polaris/schema';
import type { QueryClient } from '@tanstack/react-query';
import { QueryClientProvider } from '@tanstack/react-query';
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
} from '@tanstack/react-router';
import { beforeEach, describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-react';
import { VersionDialogs } from '@/features/versions/components/VersionDialogs';
import { useVersionDialogs } from '@/features/versions/hooks/use-version-dialogs';
import { useVersionStatus } from '@/features/versions/hooks/use-version-status';
import {
  type FakeNotices,
  fakeNotices,
  noticeOf,
  replyNotices,
} from '@/features/versions/testing/fake-notices';
import { createQueryClient } from '@/shared/query/query-client';
import { listenWorkspaceEvents } from '@/shared/realtime/workspace-events';
import {
  type FakeVersions,
  fakeVersions,
  replyVersions,
} from '@/shared/testing/fake-versions';
import { type ApiCall, HttpMethod, stubApi } from '@/shared/testing/stub-api';

const WS = 'polaris';
const DOC_ID = '0192f0a0-0000-7000-8000-000000000003';
const WORKSPACE_ID = '0192f0a0-0000-7000-8000-000000000001';
const NOTES = { changeSummary: 'FR-01 수정', changeReason: '검토 반영' };
const NOBODY = '알림 받을 사람 없음';
const LOAD_FAILED = '알림 받을 사람을 불러오지 못했습니다.';
const NOTE = '로그인 안내 추가로 1일 늘어남';
const OPEN = 1;
const at = () => new Date().toISOString();

let versions: FakeVersions;
let notices: FakeNotices;
let client: QueryClient;
let calls: ApiCall[];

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

async function openList() {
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

function tag(label: string) {
  replyVersions(versions, {
    method: HttpMethod.Post,
    path: `/documents/${DOC_ID}/versions`,
    body: { label, ...NOTES },
  });
}

const idOf = (label: string) =>
  versions.versions.find((version) => version.label === label)?.id ?? '';

const recipientCalls = () =>
  calls
    .map(({ path }) => path.split('/notice-recipients?')[1])
    .filter((query) => query !== undefined);

beforeEach(() => {
  versions = fakeVersions();
  tag('1.0.0');
  tag('1.1.0');
  versions.changing = true;
  notices = fakeNotices();
  client = createQueryClient();
  calls = stubApi(
    (call) => replyNotices(versions, notices, call) ?? { status: 404 },
  );
});

describe('알림 받을 사람 (C13-1 · C13-3 · C15-3 · CD-25)', () => {
  it('새 버전 창과 복원 확인 창이 각각의 기준으로 받는 사람을 보인다', async () => {
    notices.people = [noticeOf('지은').person, noticeOf('준호').person];
    const { screen, list } = await openList();
    await list.getByRole('button', { name: '새 버전' }).click();
    const create = screen.getByRole('dialog', { name: '새 버전' });
    const line = create.getByRole('region', { name: '알림 받을 사람' });
    await expect.element(line.getByText('지은')).toBeVisible();
    await expect.element(line.getByText('준호')).toBeVisible();
    expect(recipientCalls()).toEqual(['event=tag']);
    await create.getByRole('button', { name: '취소' }).click();

    await list.getByRole('button', { name: 'v1.0.0으로 복원' }).click();
    const confirm = screen.getByRole('dialog', {
      name: 'v1.0.0으로 복원할까요?',
    });
    await expect
      .element(
        confirm
          .getByRole('region', { name: '알림 받을 사람' })
          .getByText('지은'),
      )
      .toBeVisible();
    expect(recipientCalls().at(-1)).toBe(
      `event=restore&versionId=${idOf('1.0.0')}`,
    );
  });

  it('아무도 없으면 "알림 받을 사람 없음" 배지를 보이고 태그는 달린다(AC-CD-13)', async () => {
    const { screen, list } = await openList();
    await list.getByRole('button', { name: '새 버전' }).click();
    const create = screen.getByRole('dialog', { name: '새 버전' });
    await expect.element(create.getByText(NOBODY)).toBeVisible();
    await create.getByLabelText('무엇을 바꿨나').fill('문구 정리');
    await create.getByLabelText('왜 바꿨나').fill('오탈자');
    await create.getByRole('button', { name: '태그 달기' }).click();
    await expect
      .element(list.getByText('v1.2.0', { exact: true }))
      .toBeVisible();
  });

  it('불러오지 못해도 태그와 복원을 막지 않는다', async () => {
    notices.failing = true;
    const { screen, list } = await openList();
    await list.getByRole('button', { name: '새 버전' }).click();
    const create = screen.getByRole('dialog', { name: '새 버전' });
    await expect.element(create.getByText(LOAD_FAILED)).toBeVisible();
    await create.getByLabelText('무엇을 바꿨나').fill('문구 정리');
    await create.getByLabelText('왜 바꿨나').fill('오탈자');
    await create.getByRole('button', { name: '태그 달기' }).click();
    await expect
      .element(list.getByText('v1.2.0', { exact: true }))
      .toBeVisible();

    await list.getByRole('button', { name: 'v1.0.0으로 복원' }).click();
    const confirm = screen.getByRole('dialog', {
      name: 'v1.0.0으로 복원할까요?',
    });
    await expect.element(confirm.getByText(LOAD_FAILED)).toBeVisible();
    await confirm.getByRole('button', { name: '복원', exact: true }).click();
    await expect.element(list.getByText('v1.0.0 · 변경 없음')).toBeVisible();
  });
});

/** v1.1.0: 태그 알림 3명(확인 2) · 복원 알림 1명(확인 1) */
function sendNotices() {
  notices.notices.set(idOf('1.1.0'), [
    noticeOf('민석', { acknowledgedAt: at(), appliedAt: at() }),
    noticeOf('지은', { acknowledgedAt: at(), scheduleImpactNote: NOTE }),
    noticeOf('준호'),
    noticeOf('하늘', { event: 'restore', acknowledgedAt: at() }),
  ]);
}

/** 문서 버전이 바뀌었다는 팀 SSE 하나를 실제 듣기 코드로 흘린다 */
function emitVersionChanged() {
  const source = Object.assign(new EventTarget(), { readyState: OPEN });
  listenWorkspaceEvents({
    source,
    ws: WS,
    client,
    onAccessLost: () => {},
  });
  const event: SseEvent = {
    entity: SseEntity.enum.document_version,
    op: SseOp.enum.updated,
    id: idOf('1.1.0'),
    workspaceId: WORKSPACE_ID,
    docId: DOC_ID,
    at: at(),
  };
  source.dispatchEvent(
    new MessageEvent(SSE_EVENT_NAME, { data: JSON.stringify(event) }),
  );
}

describe('확인 n/m과 응답 목록 (C13-2 · CD-24)', () => {
  it('배지를 누르면 받은 사람마다 응답과 메모를 펼치고, 복원 알림은 따로 센다(AC-CD-05)', async () => {
    sendNotices();
    const { list } = await openList();
    const badge = list.getByRole('button', { name: 'v1.1.0 확인 2/3' });
    await expect.element(badge).toHaveAttribute('aria-expanded', 'false');
    await badge.click();
    const panel = list.getByRole('region', { name: 'v1.1.0 변경 알림 3명' });
    const people = panel.getByRole('listitem');
    await expect.element(people.nth(0).getByText('민석')).toBeVisible();
    await expect.element(people.nth(0).getByText('확인함')).toBeVisible();
    await expect.element(people.nth(0).getByText('반영함')).toBeVisible();
    await expect.element(people.nth(1).getByText('지은')).toBeVisible();
    await expect
      .element(people.nth(1).getByText('일정 영향 있음'))
      .toBeVisible();
    await expect
      .element(people.nth(1).getByText(`메모 · ${NOTE}`))
      .toBeVisible();
    await expect.element(people.nth(2).getByText('준호')).toBeVisible();
    await expect.element(people.nth(2).getByText('미확인')).toBeVisible();
    expect(people.nth(3).query()).toBeNull();

    await list.getByRole('button', { name: 'v1.1.0 복원 · 확인 1/1' }).click();
    const restored = list.getByRole('region', { name: 'v1.1.0 복원 알림 1명' });
    await expect.element(restored.getByText('하늘')).toBeVisible();
    expect(panel.query()).toBeNull();
    expect(list.getByRole('button', { name: /^v1\.0\.0 확인/ }).query()).toBe(
      null,
    );
  });

  it('남이 응답하면 SSE로 숫자와 펼친 목록이 함께 바뀌고, 모두 확인하면 성공 색이다', async () => {
    sendNotices();
    const { list } = await openList();
    await list.getByRole('button', { name: 'v1.1.0 확인 2/3' }).click();
    await expect.element(list.getByText('미확인')).toBeVisible();
    expect(list.getByText('확인 2/3').element().className).toContain(
      'status-neutral',
    );

    const waiting = notices.notices
      .get(idOf('1.1.0'))
      ?.find(({ acknowledgedAt }) => acknowledgedAt === null);
    if (waiting) {
      waiting.acknowledgedAt = at();
    }
    emitVersionChanged();
    await expect
      .element(list.getByRole('button', { name: 'v1.1.0 확인 3/3' }))
      .toBeVisible();
    await expect.element(list.getByText('미확인')).not.toBeInTheDocument();
    expect(list.getByText('확인 3/3').element().className).toContain(
      'status-success',
    );
  });

  it('응답을 불러오지 못하면 알린다', async () => {
    sendNotices();
    notices.failing = true;
    const { list } = await openList();
    await list.getByRole('button', { name: 'v1.1.0 확인 2/3' }).click();
    await expect
      .element(list.getByRole('alert'))
      .toHaveTextContent('알림 응답을 불러오지 못했습니다.');
  });
});
