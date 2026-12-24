import {
  type ChangeNoticeItem,
  SSE_EVENT_NAME,
  SseEntity,
  type SseEvent,
  SseOp,
} from '@polaris/schema';
import type { QueryClient } from '@tanstack/react-query';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  type FakeNotices,
  fakeNotices,
  noticeOf,
  replyNotices,
} from '@/features/versions/testing/fake-notices';
import {
  changedVersions,
  DOC_ID,
  openVersionList,
  versionId,
  WS,
} from '@/features/versions/testing/version-list-harness';
import { createQueryClient } from '@/shared/query/query-client';
import { listenWorkspaceEvents } from '@/shared/realtime/workspace-events';
import type { FakeVersions } from '@/shared/testing/fake-versions';
import { stubApi } from '@/shared/testing/stub-api';

const WORKSPACE_ID = '0192f0a0-0000-7000-8000-000000000001';
const NOTE = '로그인 안내 추가로 1일 늘어남';
const OPEN = 1;
const FR = {
  itemKey: '0192f0a0-0000-7000-8000-0000000000f1',
  code: 'FR-01',
  label: '공고 저장',
  kind: 'requirement',
  contracts: [],
} satisfies ChangeNoticeItem;
const at = () => new Date().toISOString();

let versions: FakeVersions;
let notices: FakeNotices;
let client: QueryClient;

beforeEach(() => {
  versions = changedVersions();
  notices = fakeNotices();
  client = createQueryClient();
  stubApi((call) => replyNotices(versions, notices, call) ?? { status: 404 });
});

/** v1.1.0: 태그 알림 3명(확인 2) · 복원 알림 1명(확인 1) */
function sendNotices() {
  notices.notices.set(versionId(versions, '1.1.0'), [
    noticeOf('민석', {
      acknowledgedAt: at(),
      appliedAt: at(),
      items: [FR],
    }),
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
    id: versionId(versions, '1.1.0'),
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
    const { list } = await openVersionList(client);
    const badge = list.getByRole('button', { name: 'v1.1.0 확인 2/3' });
    await expect.element(badge).toHaveAttribute('aria-expanded', 'false');
    await badge.click();
    const panel = list.getByRole('region', { name: 'v1.1.0 변경 알림 3명' });
    const people = panel.getByRole('listitem');
    await expect.element(people.nth(0).getByText('민석')).toBeVisible();
    await expect.element(people.nth(0).getByText('FR-01')).toBeVisible();
    await expect
      .element(panel.getByText('변경 알림 3명 · FR-01'))
      .toBeVisible();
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
    const { list } = await openVersionList(client);
    await list.getByRole('button', { name: 'v1.1.0 확인 2/3' }).click();
    await expect.element(list.getByText('미확인')).toBeVisible();
    expect(list.getByText('확인 2/3').element().className).toContain(
      'status-neutral',
    );

    const waiting = notices.notices
      .get(versionId(versions, '1.1.0'))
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
    const { list } = await openVersionList(client);
    await list.getByRole('button', { name: 'v1.1.0 확인 2/3' }).click();
    await expect
      .element(list.getByRole('alert'))
      .toHaveTextContent('알림 응답을 불러오지 못했습니다.');
  });
});
