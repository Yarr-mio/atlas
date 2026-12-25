import { InboxTargetType } from '@polaris/schema';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FAKE_ISSUE_ME, type FakeIssues } from '@/shared/testing/fake-issues';
import { useViewport } from '@/shared/testing/viewport';
import {
  type IssueDetailServer,
  ISSUE_PATH,
  JIEUN,
  stubIssueDetail,
} from '@/routes/testing/issue-detail-fakes';
import { renderAt } from '@/routes/testing/render-route';

let server: IssueDetailServer;
let store: FakeIssues;

beforeEach(() => {
  server = stubIssueDetail();
  store = server.store;
});

afterEach(() => {
  vi.restoreAllMocks();
});

type Screen = Awaited<ReturnType<typeof renderAt>>['screen'];

function heightOf(target: ReturnType<Screen['getByRole']>) {
  return target.element().getBoundingClientRect().height;
}

async function pickKind(screen: Screen, kind: string) {
  await screen.getByRole('combobox', { name: '기록 종류' }).click();
  await screen.getByRole('option', { name: kind }).click();
}

async function record(screen: Screen, text: string) {
  await screen.getByRole('textbox', { name: '진행 기록' }).fill(text);
  await screen.getByRole('button', { name: '기록', exact: true }).click();
}

describe('이슈 진행 기록 · 인계(E04 · E05)', () => {
  useViewport({ width: 1280, height: 800 });

  it('진척 · 막힘 · 인계를 남기면 타임라인에 붙고, 인계 받은 사람의 받은함 항목은 그 기록으로 간다', async () => {
    const { screen, router } = await renderAt(ISSUE_PATH);
    const timeline = screen.getByRole('list', { name: '타임라인' });

    await record(screen, '재연결 처리 중');
    await expect.element(timeline.getByText('재연결 처리 중')).toBeVisible();
    await pickKind(screen, '막힘');
    await record(screen, 'API 결정 대기');
    await expect.element(timeline.getByText('API 결정 대기')).toBeVisible();

    await pickKind(screen, '인계');
    const dialog = screen.getByRole('dialog', { name: '인계' });
    await dialog
      .getByRole('textbox', { name: '다음 할 일' })
      .fill('리플레이 API 붙이기');
    await dialog
      .getByRole('textbox', { name: '주의점' })
      .fill('iOS 복귀 때 close가 늦다');
    await dialog.getByRole('combobox', { name: '담당 바꾸기' }).click();
    await screen.getByRole('option', { name: JIEUN.name }).click();
    await dialog.getByRole('button', { name: '인계', exact: true }).click();
    await expect.element(dialog).not.toBeInTheDocument();
    await expect
      .element(timeline.getByText('리플레이 API 붙이기'))
      .toBeVisible();
    await expect
      .element(timeline.getByText('주의점: iOS 복귀 때 close가 늦다'))
      .toBeVisible();
    expect(store.detail.updates).toEqual([
      { kind: 'progress', summary: '재연결 처리 중' },
      { kind: 'blocked', summary: 'API 결정 대기' },
      {
        kind: 'handoff',
        next: '리플레이 API 붙이기',
        blockers: 'iOS 복귀 때 close가 늦다',
        commitSha: null,
        links: [],
        assigneeIds: [JIEUN.id],
      },
    ]);

    const entryId = store.detail.timeline.at(-1)?.id ?? '';
    server.inbox.push({
      id: crypto.randomUUID(),
      kind: 'issue_handoff',
      actor: { id: FAKE_ISSUE_ME.userId, name: FAKE_ISSUE_ME.name },
      target: {
        type: InboxTargetType.Issue,
        projectKey: 'ATLAS',
        issueNumber: 1,
        issueKey: 'ATLAS-1',
        title: '채팅 API 재연결',
        summary: '리플레이 API 붙이기',
        entryId,
        deleted: false,
      },
      createdAt: new Date().toISOString(),
      resolvedAt: null,
    });
    await router.navigate({
      to: '/w/$ws/p/$projectKey/issues',
      params: { ws: 'polaris', projectKey: 'ATLAS' },
    });
    await screen.getByRole('button', { name: /^나에게 온 요청/ }).click();
    await screen
      .getByRole('dialog', { name: '나에게 온 요청' })
      .getByRole('button', { name: /ATLAS-1 채팅 API 재연결 · 인계/ })
      .click();

    expect(router.state.location.search).toEqual({ entry: entryId });
    await expect
      .element(
        screen.getByRole('listitem').filter({ hasText: '리플레이 API 붙이기' }),
      )
      .toHaveAttribute('aria-current', 'true');
  });

  it('머리의 `인계`로도 인계 창을 연다', async () => {
    const { screen } = await renderAt(ISSUE_PATH);
    await screen.getByRole('button', { name: '인계', exact: true }).click();
    await expect
      .element(screen.getByRole('dialog', { name: '인계' }))
      .toBeVisible();
  });

  it.each([
    ['진척', '기록'],
    ['댓글', '남기기'],
  ])('%s을 고르면 종류 상자와 버튼의 높이가 같다', async (kind, submit) => {
    const { screen } = await renderAt(ISSUE_PATH);
    await pickKind(screen, kind);
    const picker = screen.getByRole('combobox', { name: '기록 종류' });
    const button = screen.getByRole('button', { name: submit, exact: true });
    await expect.element(button).toBeVisible();
    expect(heightOf(picker)).toBe(heightOf(button));
  });

  it('진행 기록 입력칸과 종류 상자의 높이가 같다', async () => {
    const { screen } = await renderAt(ISSUE_PATH);
    const input = screen.getByRole('textbox', { name: '진행 기록' });
    await expect.element(input).toBeVisible();
    const picker = screen.getByRole('combobox', { name: '기록 종류' });
    expect(input.element().parentElement?.getBoundingClientRect().height).toBe(
      heightOf(picker),
    );
  });
});
