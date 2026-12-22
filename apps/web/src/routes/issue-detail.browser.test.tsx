import { type InboxItem, InboxTargetType, mentionToken } from '@polaris/schema';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { HttpStatus } from '@/shared/api-client';
import {
  FAKE_ISSUE_ME,
  type FakeIssues,
  fakeIssues,
  replyIssues,
  seedIssue,
} from '@/shared/testing/fake-issues';
import { fakeProjects, readProjects } from '@/shared/testing/fake-projects';
import { stubShellApi } from '@/shared/testing/fake-shell';
import type { ApiCall } from '@/shared/testing/stub-api';
import { useViewport } from '@/shared/testing/viewport';
import { topBarCrumbs } from '@/routes/testing/dev-doc-screen-fakes';
import { OWNER_SHELL, renderAt } from '@/routes/testing/render-route';

const ISSUE_PATH = '/w/polaris/p/ATLAS/issues/ATLAS-1';
const TEAM_PATH = '/workspaces/polaris';
const INBOX = '/workspaces/polaris/inbox';
const ISSUE_API = '/workspaces/polaris/projects/ATLAS/issues/1';
const JIEUN = {
  id: '0193a000-0000-7000-8000-0000000000e2',
  name: '지은',
  email: 'jieun@example.com',
};
const TEAM = {
  id: '0193a000-0000-7000-8000-0000000000aa',
  slug: 'polaris',
  name: 'Polaris 팀',
  role: 'owner' as const,
};
const SHELL = {
  ...OWNER_SHELL,
  me: { ...OWNER_SHELL.me, id: FAKE_ISSUE_ME.userId },
};
const SERVER_ERROR = 500;

let store: FakeIssues;
let inboxItems: InboxItem[];
let failDetail: boolean;

function replyInbox(call: ApiCall) {
  if (call.path === `${INBOX}/count`) {
    return { body: { open: inboxItems.length } };
  }
  if (call.path.startsWith(`${INBOX}?`)) {
    return { body: { items: inboxItems, nextCursor: null } };
  }
  if (call.path.startsWith(INBOX) && call.path.endsWith('/resolve')) {
    return { status: HttpStatus.NoContent };
  }
  return undefined;
}

beforeEach(() => {
  store = fakeIssues();
  store.members = [JIEUN];
  inboxItems = [];
  failDetail = false;
  seedIssue(store, 'ATLAS', { title: '채팅 API 재연결', bodyMd: '처음 설명' });
  const projects = readProjects(fakeProjects());
  stubShellApi(SHELL, (call: ApiCall) => {
    if (call.path === TEAM_PATH) {
      return { body: TEAM };
    }
    if (failDetail && call.path === ISSUE_API) {
      return { status: SERVER_ERROR, body: { code: 'server.internal' } };
    }
    return replyInbox(call) ?? replyIssues(store, call) ?? projects(call);
  });
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('이슈 상세(E04)', () => {
  useViewport({ width: 1280, height: 800 });

  it('제목과 본문을 그 자리에서 고치면 version을 실어 저장한다', async () => {
    const { screen } = await renderAt(ISSUE_PATH);
    await expect.poll(topBarCrumbs).toEqual(['이슈', 'ATLAS-1']);
    await screen.getByRole('button', { name: '채팅 API 재연결' }).click();
    const title = screen.getByRole('textbox', { name: '이슈 제목' });
    await title.fill('채팅 소켓 재연결');
    await userEvent.keyboard('{Enter}');
    await expect
      .element(screen.getByRole('heading', { name: '채팅 소켓 재연결' }))
      .toBeVisible();

    await screen.getByRole('button', { name: '고치기' }).click();
    await screen
      .getByRole('textbox', { name: '설명' })
      .fill('끊기면 다시 잇는다');
    await screen.getByRole('button', { name: '저장' }).click();
    await expect.element(screen.getByText('끊기면 다시 잇는다')).toBeVisible();
    expect(store.detail.patches).toEqual([
      { version: 1, title: '채팅 소켓 재연결' },
      { version: 2, bodyMd: '끊기면 다시 잇는다' },
    ]);
  });

  it('저장이 version 충돌이면 쓰던 글을 두고 지금 값을 보여 주며, 내 글로 저장할 수 있다', async () => {
    const { screen } = await renderAt(ISSUE_PATH);
    await screen.getByRole('button', { name: '고치기' }).click();
    const body = screen.getByRole('textbox', { name: '설명' });
    await body.fill('내가 쓴 설명');
    store.detail.conflictNext = { bodyMd: '다른 사람이 쓴 설명' };
    await screen.getByRole('button', { name: '저장' }).click();

    const alert = screen.getByRole('alert');
    await expect
      .element(alert.getByText(/다른 사람이 먼저 바꿨습니다/))
      .toBeVisible();
    await expect.element(alert.getByText('다른 사람이 쓴 설명')).toBeVisible();
    await expect.element(body).toHaveValue('내가 쓴 설명');

    await alert.getByRole('button', { name: '내 글로 저장' }).click();
    await expect.element(screen.getByText('내가 쓴 설명')).toBeVisible();
    expect(store.detail.patches.at(-1)).toEqual({
      version: 2,
      bodyMd: '내가 쓴 설명',
    });
  });

  it('속성: 상태(G07) · blocked 사유 · 우선순위를 바꾼다', async () => {
    const { screen } = await renderAt(ISSUE_PATH);
    const panel = screen.getByRole('complementary', { name: '이슈 속성' });
    await panel.getByRole('button', { name: '상태: todo' }).click();
    await screen.getByRole('menuitemradio', { name: 'in_progress' }).click();
    await expect
      .element(panel.getByRole('button', { name: '상태: in_progress' }))
      .toBeVisible();

    await panel.getByRole('button', { name: '상태: in_progress' }).click();
    await screen.getByRole('checkbox', { name: 'blocked로 표시' }).click();
    await screen
      .getByRole('textbox', { name: '막힌 사유' })
      .fill('API 결정 대기');
    await userEvent.keyboard('{Enter}');
    await userEvent.keyboard('{Escape}');

    await panel.getByRole('combobox', { name: '우선순위' }).click();
    await screen.getByRole('option', { name: '높음' }).click();

    await expect
      .poll(() => store.detail.patches.map(({ version: _v, ...rest }) => rest))
      .toEqual([
        { status: 'in_progress' },
        { blocked: true, blockedReason: null },
        { blocked: true, blockedReason: 'API 결정 대기' },
        { priority: 'high' },
      ]);
  });

  it('연결 탭: GitHub PR URL을 잇고 뗀다', async () => {
    const { screen } = await renderAt(ISSUE_PATH);
    await screen.getByRole('tab', { name: '연결' }).click();
    await screen.getByRole('combobox', { name: '연결 종류' }).click();
    await screen.getByRole('option', { name: 'GitHub PR · 이슈' }).click();
    await screen
      .getByRole('textbox', { name: 'GitHub PR · 이슈 URL' })
      .fill('https://github.com/Org/Atlas-Web/pull/42');
    await userEvent.keyboard('{Enter}');

    const list = screen.getByRole('list', { name: '연결' });
    await expect
      .element(list.getByRole('link', { name: 'org/atlas-web#42' }))
      .toBeVisible();
    await expect
      .element(
        screen
          .getByRole('list', { name: '브랜치 · PR' })
          .getByText('org/atlas-web#42'),
      )
      .toBeVisible();
    await list.getByRole('button', { name: 'org/atlas-web#42 떼기' }).click();
    await expect.poll(() => store.detail.links).toEqual([]);
  });

  it('댓글 @멘션 → 받은함 항목을 누르면 그 댓글로 간다', async () => {
    const { screen, router } = await renderAt(ISSUE_PATH);
    await screen.getByRole('textbox', { name: '댓글 입력' }).click();
    await userEvent.keyboard('@지');
    await screen.getByRole('option', { name: /지은/ }).click();
    await userEvent.keyboard('확인 부탁');
    await screen.getByRole('button', { name: '남기기' }).click();
    await expect
      .poll(() => store.detail.comments)
      .toEqual([`${mentionToken('지은', JIEUN.id)} 확인 부탁`]);
    const timeline = screen.getByRole('list', { name: '타임라인' });
    await expect.element(timeline.getByText('@지은')).toBeVisible();

    const entryId = store.detail.timeline[0]?.id ?? '';
    inboxItems = [
      {
        id: crypto.randomUUID(),
        kind: 'mention',
        actor: { id: FAKE_ISSUE_ME.userId, name: '민석' },
        target: {
          type: InboxTargetType.Issue,
          projectKey: 'ATLAS',
          issueNumber: 1,
          issueKey: 'ATLAS-1',
          title: '채팅 API 재연결',
          summary: '@지은 확인 부탁',
          entryId,
          deleted: false,
        },
        createdAt: new Date().toISOString(),
        resolvedAt: null,
      },
    ];
    await router.navigate({
      to: '/w/$ws/p/$projectKey/issues',
      params: { ws: 'polaris', projectKey: 'ATLAS' },
    });
    await screen.getByRole('button', { name: /^나에게 온 요청/ }).click();
    const popover = screen.getByRole('dialog', { name: '나에게 온 요청' });
    await popover
      .getByRole('button', { name: /ATLAS-1 채팅 API 재연결 · 댓글/ })
      .click();

    expect(router.state.location.search).toEqual({ entry: entryId });
    await expect
      .element(screen.getByRole('listitem').filter({ hasText: '확인 부탁' }))
      .toHaveAttribute('aria-current', 'true');
  });

  it('내 댓글은 고치고 지울 수 있다', async () => {
    const { screen } = await renderAt(ISSUE_PATH);
    await screen.getByRole('textbox', { name: '댓글 입력' }).fill('첫 댓글');
    await screen.getByRole('button', { name: '남기기' }).click();
    const timeline = screen.getByRole('list', { name: '타임라인' });
    await timeline.getByRole('button', { name: '댓글 더보기' }).click();
    await screen.getByRole('menuitem', { name: '수정' }).click();
    await timeline
      .getByRole('textbox', { name: '댓글 입력' })
      .fill('고친 댓글');
    await timeline.getByRole('button', { name: '저장' }).click();
    await expect.element(timeline.getByText('고친 댓글')).toBeVisible();
    await expect.element(timeline.getByText(/수정됨/)).toBeVisible();

    await timeline.getByRole('button', { name: '댓글 더보기' }).click();
    await screen.getByRole('menuitem', { name: '삭제' }).click();
    await screen
      .getByRole('dialog', { name: '이 댓글을 삭제할까요?' })
      .getByRole('button', { name: '삭제' })
      .click();
    await expect
      .element(screen.getByText('아직 기록이나 댓글이 없습니다.'))
      .toBeVisible();
  });

  it('없는 이슈(404)는 볼 수 없음, 서버 오류는 다시 시도 안내', async () => {
    const missing = await renderAt('/w/polaris/p/ATLAS/issues/ATLAS-9');
    await expect
      .element(missing.screen.getByText('이 문서를 볼 수 없습니다'))
      .toBeVisible();

    failDetail = true;
    const { screen } = await renderAt(ISSUE_PATH);
    await expect
      .element(screen.getByText(/이슈를 불러오지 못했습니다/))
      .toBeVisible();
    failDetail = false;
    await screen.getByRole('button', { name: '다시 시도' }).click();
    await expect
      .element(screen.getByRole('heading', { name: '채팅 API 재연결' }))
      .toBeVisible();
  });
});
