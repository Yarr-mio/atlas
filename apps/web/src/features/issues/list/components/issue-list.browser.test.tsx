import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  fakeIssue,
  type FakeIssues,
  JIEUN,
  MINSEOK,
  replyIssuePeople,
  replyIssues,
} from '@/shared/testing/fake-issue-board';
import {
  LIST_PATH,
  renderIssues,
} from '@/features/issues/testing/render-issues';
import { type FakeDevDocs, replyDevDocs } from '@/shared/testing/fake-dev-docs';
import { type ApiCall, stubApi } from '@/shared/testing/stub-api';
import { useViewport } from '@/shared/testing/viewport';

let store: FakeIssues;
let calls: ApiCall[];

const LABEL = { id: crypto.randomUUID(), name: 'api', color: 'info' as const };

beforeEach(() => {
  store = {
    issues: [
      fakeIssue(5, 'todo', { blocked: true, assignees: [MINSEOK] }),
      fakeIssue(2, 'todo'),
      fakeIssue(9, 'in_progress', { labels: [LABEL], assignees: [JIEUN] }),
      fakeIssue(1, 'done', { assignees: [MINSEOK] }),
    ],
    labels: [LABEL],
  };
  const tree: FakeDevDocs = { common: [], repositories: [], branches: [] };
  calls = stubApi(
    (call) =>
      replyIssuePeople(call) ??
      replyIssues(store, call) ??
      replyDevDocs(tree, call) ?? { body: {} },
  );
});

afterEach(() => {
  vi.restoreAllMocks();
});

type Screen = Awaited<ReturnType<typeof renderIssues>>['screen'];

function rowKeys(screen: Screen): string[] {
  return screen
    .getByRole('row')
    .elements()
    .slice(1)
    .map((row) => row.querySelector('td')?.textContent ?? '');
}

function lastListCall(): string {
  return (
    calls.filter((call) => /\/issues(\?|$)/.test(call.path)).at(-1)?.path ?? ''
  );
}

describe('이슈 목록(E02 · G06)', () => {
  useViewport({ width: 1440, height: 900 });

  it('필터를 조합하면 주소에 남고, 새로 열어도 그대로다', async () => {
    const first = await renderIssues(LIST_PATH);
    await expect.poll(() => rowKeys(first.screen)).toHaveLength(4);

    await first.screen.getByRole('button', { name: '필터' }).click();
    const filters = first.screen.getByRole('dialog', { name: '이슈 필터' });
    await filters.getByRole('button', { name: 'todo' }).click();
    await filters.getByRole('checkbox', { name: 'blocked만' }).click();
    await expect.poll(() => rowKeys(first.screen)).toEqual(['ATLAS-5']);
    await expect.element(filters.getByText('조건 2개')).toBeVisible();
    expect(lastListCall()).toContain('status=todo');
    expect(lastListCall()).toContain('blocked=true');

    await first.reload();
    await expect.poll(() => rowKeys(first.screen)).toEqual(['ATLAS-5']);
    await expect
      .element(first.screen.getByRole('button', { name: '필터 2' }))
      .toBeVisible();
  });

  it('필터 팝오버 체크박스는 키보드로 고르고, 초기화하면 전체', async () => {
    const { screen } = await renderIssues(`${LIST_PATH}?blocked=1`);
    await expect.poll(() => rowKeys(screen)).toEqual(['ATLAS-5']);
    await screen.getByRole('button', { name: '필터 1' }).click();
    const filters = screen.getByRole('dialog', { name: '이슈 필터' });
    await filters.getByRole('button', { name: '필터 초기화' }).click();
    await expect.poll(() => rowKeys(screen)).toHaveLength(4);
  });

  it('담당: 나는 "내 이슈" 목록이다', async () => {
    const { screen } = await renderIssues(`${LIST_PATH}?assignee=me`);
    await expect.poll(() => rowKeys(screen)).toEqual(['ATLAS-5', 'ATLAS-1']);
    await expect
      .element(screen.getByRole('button', { name: '담당: 나' }))
      .toBeVisible();
  });

  it('담당을 여러 명 · 담당 없음까지 고르고, 새로 고쳐도 그대로다', async () => {
    const view = await renderIssues(LIST_PATH);
    const { screen } = view;
    await screen.getByRole('button', { name: '담당: 전체' }).click();
    const people = screen.getByRole('dialog', { name: '담당', exact: true });
    await people.getByRole('checkbox', { name: '민석 (나)' }).click();
    await expect.poll(() => rowKeys(screen)).toEqual(['ATLAS-5', 'ATLAS-1']);
    await people.getByRole('checkbox', { name: '지은' }).click();
    await expect
      .poll(() => rowKeys(screen))
      .toEqual(['ATLAS-5', 'ATLAS-9', 'ATLAS-1']);
    await people.getByRole('checkbox', { name: '담당 없음' }).click();
    await expect.poll(() => rowKeys(screen)).toHaveLength(4);
    expect(lastListCall()).toContain(`assignee=me,${JIEUN.userId},none`);
    await people.getByRole('checkbox', { name: '민석 (나)' }).click();
    await expect.poll(() => rowKeys(screen)).toEqual(['ATLAS-2', 'ATLAS-9']);

    await view.reload();
    await expect.poll(() => rowKeys(screen)).toEqual(['ATLAS-2', 'ATLAS-9']);
    await screen.getByRole('button', { name: '담당: 지은 외 1' }).click();
    await expect
      .element(people.getByRole('checkbox', { name: '지은' }))
      .toBeChecked();
    await expect
      .element(people.getByRole('checkbox', { name: '민석 (나)' }))
      .not.toBeChecked();
  });

  it('필터 팝오버의 담당은 머리 칸과 같은 값이고, 초기화하면 함께 풀린다(G06)', async () => {
    const { screen } = await renderIssues(LIST_PATH);
    await screen.getByRole('button', { name: '필터' }).click();
    const filters = screen.getByRole('dialog', { name: '이슈 필터' });
    await filters.getByRole('checkbox', { name: '지은' }).click();
    await expect.poll(() => rowKeys(screen)).toEqual(['ATLAS-9']);
    await expect.element(filters.getByText('조건 1개')).toBeVisible();
    await expect
      .element(screen.getByRole('button', { name: '담당: 지은' }))
      .toBeVisible();
    await filters.getByRole('button', { name: '필터 초기화' }).click();
    await expect.poll(() => rowKeys(screen)).toHaveLength(4);
    await expect
      .element(screen.getByRole('button', { name: '담당: 전체' }))
      .toBeVisible();
  });

  it('나간 팀원 id가 주소에 남아 있어도 화면이 뜨고, 끌 수 있다', async () => {
    const { screen } = await renderIssues(
      `${LIST_PATH}?assignee=${crypto.randomUUID()}`,
    );
    await expect
      .element(screen.getByText('조건에 맞는 이슈가 없습니다.'))
      .toBeVisible();
    await screen.getByRole('button', { name: '담당: 나간 팀원' }).click();
    await screen
      .getByRole('dialog', { name: '담당', exact: true })
      .getByRole('checkbox', { name: '나간 팀원' })
      .click();
    await expect.poll(() => rowKeys(screen)).toHaveLength(4);
  });

  it('정렬은 목록에만 있고, 커서로 더 불러온다', async () => {
    store.pageSize = 2;
    const { screen } = await renderIssues(LIST_PATH);
    await expect.poll(() => rowKeys(screen)).toEqual(['ATLAS-5', 'ATLAS-2']);
    await screen.getByRole('button', { name: '더 불러오기' }).click();
    await expect
      .poll(() => rowKeys(screen))
      .toEqual(['ATLAS-5', 'ATLAS-2', 'ATLAS-9', 'ATLAS-1']);
    await expect
      .element(screen.getByRole('button', { name: '더 불러오기' }))
      .not.toBeInTheDocument();

    await screen.getByRole('combobox', { name: '정렬' }).click();
    await screen.getByRole('option', { name: '정렬: 번호' }).click();
    await expect.poll(() => rowKeys(screen)).toEqual(['ATLAS-1', 'ATLAS-2']);
    expect(lastListCall()).toContain('sort=number');
  });

  it('조건에 맞는 이슈가 없으면 안내한다', async () => {
    const { screen } = await renderIssues(
      `${LIST_PATH}?status=%5B%22canceled%22%5D`,
    );
    await expect
      .element(screen.getByText('조건에 맞는 이슈가 없습니다.'))
      .toBeVisible();
  });
});
