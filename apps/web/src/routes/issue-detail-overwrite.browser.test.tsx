import type { IssueDetail } from '@polaris/schema';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { captureEvents } from '@/shared/testing/capture-events';
import type { FakeIssues } from '@/shared/testing/fake-issues';
import { useViewport } from '@/shared/testing/viewport';
import {
  ISSUE_PATH,
  JIEUN,
  stubIssueDetail,
} from '@/routes/testing/issue-detail-fakes';
import { renderAt } from '@/routes/testing/render-route';

type Screen = Awaited<ReturnType<typeof renderAt>>['screen'];

let store: FakeIssues;
let events: ReturnType<typeof captureEvents>;

beforeEach(() => {
  events = captureEvents();
  store = stubIssueDetail().store;
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const server = () => store.issues[0]!;

/** 다른 사람이 고치기를 저장했고(version 오름) SSE로 이 화면이 상세를 다시 읽었다. 우선순위로 다시 읽은 것을 안다 */
async function otherSaves(
  screen: Screen,
  change: Partial<IssueDetail>,
  { priority, shown }: { priority: IssueDetail['priority']; shown: string },
) {
  Object.assign(server(), change, { priority, version: server().version + 1 });
  events.changed('issue', server().id);
  await expect
    .element(screen.getByRole('button', { name: /^우선순위: / }))
    .toHaveTextContent(shown);
}
const FIRST = { priority: 'urgent', shown: '긴급' } as const;
const SECOND = { priority: 'low', shown: '낮음' } as const;

async function editBody(screen: Screen) {
  await screen.getByRole('button', { name: '고치기' }).click();
  return screen.getByRole('textbox', { name: '설명' });
}

async function editTitle(screen: Screen) {
  await screen.getByRole('button', { name: '채팅 API 재연결' }).click();
  return screen.getByRole('textbox', { name: '이슈 제목' });
}

const saveBody = (screen: Screen) =>
  screen.getByRole('button', { name: '저장', exact: true }).click();
/** 제목은 포커스를 잃으면 저장된다 */
const leaveTitle = (screen: Screen) =>
  screen.getByRole('heading', { name: '설명' }).click();

/** W13 브리핑 FAIL: 고치는 동안 남이 저장하고 SSE로 다시 읽으면 새 version으로 보내 남의 글을 지웠다 */
describe('둘이 함께 고치기(W12-fix1)', () => {
  useViewport({ width: 1280, height: 800 });

  it('설명: 남이 먼저 저장한 글을 덮지 않고 고르게 하며, 내 글을 고르면 저장된다', async () => {
    const { screen } = await renderAt(ISSUE_PATH);
    const body = await editBody(screen);
    await body.fill('내가 쓴 설명');
    await otherSaves(screen, { bodyMd: '남이 쓴 설명' }, FIRST);
    await saveBody(screen);

    const alert = screen.getByRole('alert');
    await expect.element(alert.getByText('남이 쓴 설명')).toBeVisible();
    await expect.element(body).toHaveValue('내가 쓴 설명');
    expect(server().bodyMd).toBe('남이 쓴 설명');

    await alert.getByRole('button', { name: '내 글로 저장' }).click();
    await expect.element(alert).not.toBeInTheDocument();
    expect(server().bodyMd).toBe('내가 쓴 설명');
  });

  it('제목: 남이 먼저 저장한 제목을 덮지 않고, 지금 값을 고르면 남의 제목이 남는다', async () => {
    const { screen } = await renderAt(ISSUE_PATH);
    const title = await editTitle(screen);
    await title.fill('내가 쓴 제목');
    await otherSaves(screen, { title: '남이 쓴 제목' }, FIRST);
    await leaveTitle(screen);

    const alert = screen.getByRole('alert');
    await expect.element(alert.getByText('남이 쓴 제목')).toBeVisible();
    expect(server().title).toBe('남이 쓴 제목');

    await alert.getByRole('button', { name: '지금 값 쓰기' }).click();
    await expect
      .element(screen.getByRole('heading', { name: '남이 쓴 제목' }))
      .toBeVisible();
    expect(server().title).toBe('남이 쓴 제목');
  });

  it('제목 칸을 열기만 하고 나가면 그 사이 남이 바꾼 제목을 되돌리지 않는다', async () => {
    const { screen } = await renderAt(ISSUE_PATH);
    await editTitle(screen);
    await otherSaves(screen, { title: '남이 쓴 제목' }, FIRST);
    await leaveTitle(screen);

    await expect
      .element(screen.getByRole('heading', { name: '남이 쓴 제목' }))
      .toBeVisible();
    expect(store.detail.patches).toEqual([]);
  });

  it('충돌 화면이 떠 있는 동안 또 바뀌면 내 글로 저장해도 새 지금 값으로 다시 묻는다', async () => {
    const { screen } = await renderAt(ISSUE_PATH);
    const body = await editBody(screen);
    await body.fill('내가 쓴 설명');
    await otherSaves(screen, { bodyMd: '남이 쓴 설명' }, FIRST);
    await saveBody(screen);
    const alert = screen.getByRole('alert');
    await expect.element(alert.getByText('남이 쓴 설명')).toBeVisible();

    await otherSaves(screen, { bodyMd: '남이 또 쓴 설명' }, SECOND);
    await alert.getByRole('button', { name: '내 글로 저장' }).click();
    await expect.element(alert.getByText('남이 또 쓴 설명')).toBeVisible();
    expect(server().bodyMd).toBe('남이 또 쓴 설명');

    await alert.getByRole('button', { name: '내 글로 저장' }).click();
    await expect.element(alert).not.toBeInTheDocument();
    expect(server().bodyMd).toBe('내가 쓴 설명');
  });

  it('고치는 동안 남이 다른 칸만 바꾸면 묻지 않고 저장하며, 남이 바꾼 칸도 남는다', async () => {
    const { screen } = await renderAt(ISSUE_PATH);
    const body = await editBody(screen);
    await body.fill('내가 쓴 설명');
    await otherSaves(screen, {}, FIRST);
    await saveBody(screen);

    await expect.element(body).not.toBeInTheDocument();
    expect(server()).toMatchObject({
      bodyMd: '내가 쓴 설명',
      priority: 'urgent',
    });
  });

  it('설명을 고치는 동안 남이 담당을 바꿔 인계해도(version 오름) 묻지 않고 저장하며, 새 담당이 남는다', async () => {
    const { screen } = await renderAt(ISSUE_PATH);
    const body = await editBody(screen);
    await body.fill('내가 쓴 설명');
    const assignees = [{ userId: JIEUN.id, name: JIEUN.name }];
    Object.assign(server(), { assignees, version: server().version + 1 });
    events.changed('issue', server().id);
    await expect
      .element(screen.getByRole('button', { name: '지은 담당에서 빼기' }))
      .toBeVisible();
    await saveBody(screen);

    await expect.element(body).not.toBeInTheDocument();
    await expect.element(screen.getByRole('alert')).not.toBeInTheDocument();
    expect(server()).toMatchObject({ bodyMd: '내가 쓴 설명', assignees });
  });

  it('설명을 고치는 동안 남이 진척을 남겨도(version 그대로) 한 번에 저장된다', async () => {
    const { screen } = await renderAt(ISSUE_PATH);
    const body = await editBody(screen);
    await body.fill('내가 쓴 설명');
    Object.assign(server(), { blocked: true, blockedReason: '서버 대기' });
    events.changed('issue', server().id);
    await expect
      .element(screen.getByRole('button', { name: '상태: todo' }))
      .toHaveTextContent('todoblocked');
    await saveBody(screen);

    await expect.element(body).not.toBeInTheDocument();
    expect(store.detail.patches).toEqual([
      { version: 1, bodyMd: '내가 쓴 설명' },
    ]);
  });
});
