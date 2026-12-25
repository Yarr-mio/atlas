import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { fakeBranch, fakeDoc } from '@/shared/testing/fake-dev-docs';
import { useViewport } from '@/shared/testing/viewport';
import {
  type IssueDetailServer,
  ISSUE_PATH,
  stubIssueDetail,
} from '@/routes/testing/issue-detail-fakes';
import { renderAt } from '@/routes/testing/render-route';

vi.mock('@hocuspocus/provider', async (original) =>
  (await import('@/routes/testing/dev-doc-provider')).fakeDevDocProvider(
    original,
  ),
);

const DESIGN = fakeDoc('design', '채팅 API 설계');
const PLAN = fakeDoc('plan', '재연결 계획');
const OTHER = fakeDoc('plan', '알림 계획');

let server: IssueDetailServer;

beforeEach(() => {
  server = stubIssueDetail();
  const docs = [DESIGN, PLAN, OTHER];
  server.docs.branches.push(fakeBranch('feat/chat', { docs }));
  server.store.detail.docs = Object.fromEntries(
    docs.map(({ id, title }) => [id, title]),
  );
});

afterEach(() => {
  vi.restoreAllMocks();
});

type Screen = Awaited<ReturnType<typeof renderAt>>['screen'];

async function openHandoff(screen: Screen) {
  await screen.getByRole('button', { name: '인계', exact: true }).click();
  const dialog = screen.getByRole('dialog', { name: '인계', exact: true });
  await dialog.getByRole('textbox', { name: '다음 할 일' }).fill('이어서');
  return dialog;
}

describe('인계 관련 문서(E05)', () => {
  useViewport({ width: 1280, height: 800 });

  it('문서를 찾아 여러 개 고르면 id로 보내고, 타임라인에서 열리며, 이름이 바뀌면 새 이름 · 지우면 "삭제된 문서"로 보인다', async () => {
    const { screen, router } = await renderAt(ISSUE_PATH);
    const dialog = await openHandoff(screen);
    await dialog.getByRole('button', { name: '관련 문서: 없음' }).click();
    const search = dialog.getByRole('textbox', { name: '개발 문서 찾기' });
    await search.fill('계획');
    await expect
      .element(dialog.getByRole('checkbox', { name: DESIGN.title }))
      .not.toBeInTheDocument();
    await dialog.getByRole('checkbox', { name: PLAN.title }).click();
    await search.fill('api');
    await userEvent.keyboard('{Enter}');
    await dialog.getByRole('checkbox', { name: DESIGN.title }).click();
    expect(server.store.detail.updates).toEqual([]);
    await userEvent.keyboard('{Escape}');
    await expect.element(search).not.toBeInTheDocument();
    await expect
      .element(
        dialog.getByRole('button', {
          name: `관련 문서: ${DESIGN.title}, ${PLAN.title}`,
        }),
      )
      .toBeVisible();
    await dialog.getByRole('button', { name: '인계', exact: true }).click();
    await expect.element(dialog).not.toBeInTheDocument();
    expect(server.store.detail.updates).toMatchObject([
      { kind: 'handoff', links: [PLAN.id, DESIGN.id] },
    ]);

    const timeline = screen.getByRole('list', { name: '타임라인' });
    await expect
      .element(timeline.getByText(`관련 문서: ${PLAN.title}, ${DESIGN.title}`))
      .toBeVisible();
    await timeline.getByRole('link', { name: DESIGN.title }).click();
    await expect
      .element(screen.getByRole('heading', { level: 1, name: DESIGN.title }))
      .toBeVisible();
    expect(router.state.location.pathname).toBe(
      `/w/polaris/p/ATLAS/docs/${DESIGN.id}`,
    );

    const [entry] = server.store.detail.timeline;
    Object.assign(entry ?? {}, {
      links: [
        { kind: 'dev_doc', devDocId: PLAN.id, title: null },
        { kind: 'dev_doc', devDocId: DESIGN.id, title: '채팅 소켓 설계' },
      ],
    });
    router.history.back();
    await expect
      .element(timeline.getByRole('link', { name: '채팅 소켓 설계' }))
      .toBeVisible();
    await expect.element(timeline.getByText('삭제된 문서')).toBeVisible();
    await expect
      .element(timeline.getByRole('link', { name: PLAN.title }))
      .not.toBeInTheDocument();
  });

  it('창을 연 사이에 고른 문서가 지워지면 "삭제된 문서"로 보이고, 빼야 인계할 수 있다', async () => {
    const { screen, router } = await renderAt(ISSUE_PATH);
    const dialog = await openHandoff(screen);
    const submit = dialog.getByRole('button', { name: '인계', exact: true });
    await dialog.getByRole('button', { name: '관련 문서: 없음' }).click();
    await dialog.getByRole('checkbox', { name: PLAN.title }).click();
    await dialog.getByRole('checkbox', { name: DESIGN.title }).click();
    await expect.element(submit).toBeEnabled();

    const [branch] = server.docs.branches;
    Object.assign(branch ?? {}, { docs: [DESIGN, OTHER] });
    await router.options.context.queryClient.invalidateQueries();
    const deleted = dialog.getByRole('checkbox', { name: '삭제된 문서' });
    await expect.element(deleted).toBeChecked();
    await expect
      .element(
        dialog.getByRole('button', {
          name: `관련 문서: 삭제된 문서, ${DESIGN.title}`,
        }),
      )
      .toBeVisible();
    await expect.element(submit).toBeDisabled();
    await deleted.click();
    await expect.element(deleted).not.toBeInTheDocument();
    await userEvent.keyboard('{Escape}');
    await submit.click();
    await expect.element(dialog).not.toBeInTheDocument();
    expect(server.store.detail.updates).toMatchObject([{ links: [DESIGN.id] }]);
  });

  it('문서 id로 바꾸기 전에 글로 남긴 관련 문서는 글자 그대로 보인다', async () => {
    const { screen } = await renderAt(ISSUE_PATH);
    const dialog = await openHandoff(screen);
    await dialog.getByRole('button', { name: '인계', exact: true }).click();
    await expect.element(dialog).not.toBeInTheDocument();
    Object.assign(server.store.detail.timeline[0] ?? {}, {
      links: [{ kind: 'text', text: '[[옛 설계]]' }],
    });
    await screen.rerender(<></>);
    const again = await renderAt(ISSUE_PATH);
    await expect
      .element(again.screen.getByText('관련 문서: [[옛 설계]]'))
      .toBeVisible();
    await expect
      .element(again.screen.getByRole('link', { name: '[[옛 설계]]' }))
      .not.toBeInTheDocument();
  });
});
