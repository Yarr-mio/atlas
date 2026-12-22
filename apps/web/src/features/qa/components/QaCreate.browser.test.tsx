import { afterEach, describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import {
  ASSIGNEE_ERROR,
  HANEUL,
  KEY,
  LOGIN_TARGET,
  SEOYEON,
  stubCreate,
  TEAM_NAME,
  WS,
} from '@/features/qa/testing/qa-create-stub';
import { renderQaList } from '@/features/qa/testing/render-qa-list';
import { HttpMethod } from '@/shared/testing/stub-api';
import { useViewport } from '@/shared/testing/viewport';

function openPage() {
  return renderQaList({ ws: WS, projectKey: KEY, teamName: TEAM_NAME });
}

async function openDialog(
  screen: Awaited<ReturnType<typeof renderQaList>>['screen'],
) {
  await screen.getByRole('button', { name: '새 QA 건' }).click();
  await expect
    .element(screen.getByRole('dialog', { name: '새 QA 건' }))
    .toBeVisible();
}

async function pickHaneul(
  screen: Awaited<ReturnType<typeof renderQaList>>['screen'],
) {
  await screen.getByRole('button', { name: '담당자 추가' }).click();
  await screen.getByRole('option', { name: '하늘 Member' }).click();
  await userEvent.keyboard('{Escape}');
}

async function pickLoginTarget(
  screen: Awaited<ReturnType<typeof renderQaList>>['screen'],
) {
  await screen.getByRole('button', { name: '테스트 대상 추가' }).click();
  await screen.getByRole('option', { name: 'FR-01 · 로그인' }).click();
  await userEvent.keyboard('{Escape}');
}

async function pickLoginBranch(
  screen: Awaited<ReturnType<typeof renderQaList>>['screen'],
) {
  await screen.getByRole('button', { name: '개발 문서 · 브랜치 추가' }).click();
  await screen.getByRole('option', { name: 'feat/login' }).click();
  await userEvent.keyboard('{Escape}');
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('L02 새 QA 건', () => {
  useViewport({ width: 1280, height: 800 });

  it('이름과 담당자가 없으면 만들기가 꺼져 있다', async () => {
    stubCreate();
    const { screen } = await openPage();
    await openDialog(screen);
    const dialog = screen.getByRole('dialog', { name: '새 QA 건' });
    await expect.element(screen.getByText('테스트 대상')).toBeVisible();
    await expect.element(screen.getByText('개발 문서 · 브랜치')).toBeVisible();
    const due = dialog.getByLabelText('마감').element().parentElement;
    const build = screen.getByLabelText('빌드').element().parentElement;
    const scale = screen.getByRole('radiogroup', { name: '규모' }).element();
    expect(due?.getBoundingClientRect().height).toBe(
      scale.getBoundingClientRect().height,
    );
    expect(build?.getBoundingClientRect().height).toBe(
      scale.getBoundingClientRect().height,
    );
    await expect
      .element(screen.getByRole('button', { name: '만들기' }))
      .toBeDisabled();
    await screen.getByLabelText('이름').fill('로그인 흐름');
    await expect
      .element(screen.getByRole('button', { name: '만들기' }))
      .toBeDisabled();
  });

  it('만들면 모달만 닫고 목록에 보인다', async () => {
    const { calls } = stubCreate();
    const { screen } = await openPage();
    await openDialog(screen);
    await screen.getByLabelText('이름').fill('로그인 흐름');
    await pickHaneul(screen);
    await screen.getByRole('button', { name: '만들기' }).click();
    await expect
      .element(screen.getByRole('dialog', { name: '새 QA 건' }))
      .not.toBeInTheDocument();
    await expect.element(screen.getByText('로그인 흐름')).toBeVisible();
    const posted = calls.find((call) => call.method === HttpMethod.Post);
    expect(posted?.body).toEqual({
      name: '로그인 흐름',
      assigneeIds: [HANEUL.userId],
      scale: 'full',
      targets: [],
    });
  });

  it('고른 테스트 대상은 생성 요청 targets에 넣는다', async () => {
    const { calls } = stubCreate();
    const { screen } = await openPage();
    await openDialog(screen);
    await screen.getByLabelText('이름').fill('로그인 흐름');
    await pickLoginTarget(screen);
    await pickHaneul(screen);
    await screen.getByRole('button', { name: '만들기' }).click();
    await expect
      .element(screen.getByRole('dialog', { name: '새 QA 건' }))
      .not.toBeInTheDocument();
    expect(calls.find((call) => call.method === HttpMethod.Post)?.body).toEqual(
      {
        name: '로그인 흐름',
        assigneeIds: [HANEUL.userId],
        scale: 'full',
        targets: [
          {
            documentId: LOGIN_TARGET.documentId,
            itemKey: LOGIN_TARGET.itemKey,
          },
        ],
      },
    );
  });

  it('고른 브랜치는 refs로 보내고 개발 담당을 넣는다', async () => {
    const { calls } = stubCreate();
    const { screen } = await openPage();
    await openDialog(screen);
    await screen.getByLabelText('이름').fill('로그인 흐름');
    await pickLoginBranch(screen);
    expect(
      getComputedStyle(screen.getByLabelText('feat/login').element())
        .borderRadius,
    ).toBe('4px');
    await expect.element(screen.getByLabelText('담당 서연')).toBeVisible();
    await expect.element(screen.getByText('개발')).toBeVisible();
    await pickHaneul(screen);
    await screen.getByRole('button', { name: '만들기' }).click();
    await expect
      .element(screen.getByRole('dialog', { name: '새 QA 건' }))
      .not.toBeInTheDocument();
    expect(calls.find((call) => call.method === HttpMethod.Post)?.body).toEqual(
      {
        name: '로그인 흐름',
        assigneeIds: [SEOYEON.userId, HANEUL.userId],
        scale: 'full',
        targets: [],
        refs: ['feat/login'],
      },
    );
  });

  it('자동으로 넣은 담당을 빼면 다시 넣지 않는다', async () => {
    stubCreate();
    const { screen } = await openPage();
    await openDialog(screen);
    await pickLoginBranch(screen);
    await expect.element(screen.getByLabelText('담당 서연')).toBeVisible();
    await screen.getByLabelText('담당 서연').hover();
    await screen.getByRole('button', { name: '서연 담당에서 빼기' }).click();
    await expect
      .element(screen.getByLabelText('담당 서연'))
      .not.toBeInTheDocument();
    await screen.getByLabelText('feat/login').hover();
    await screen
      .getByRole('button', { name: 'feat/login 연결에서 빼기' })
      .click();
    await pickLoginBranch(screen);
    await expect.element(screen.getByLabelText('feat/login')).toBeVisible();
    await expect
      .element(screen.getByLabelText('담당 서연'))
      .not.toBeInTheDocument();
  });

  it('만드는 동안 버튼을 끄고 중복 생성을 막는다', async () => {
    const { calls, finishCreate } = stubCreate({ delayCreate: true });
    const { screen } = await openPage();
    await openDialog(screen);
    await screen.getByLabelText('이름').fill('로그인 흐름');
    await pickHaneul(screen);
    const create = screen.getByRole('button', { name: '만들기' });
    await create.click();
    await expect.element(create).toBeDisabled();
    await create.click({ force: true });
    expect(
      calls.filter((call) => call.method === HttpMethod.Post),
    ).toHaveLength(1);
    finishCreate();
    await expect
      .element(screen.getByRole('dialog', { name: '새 QA 건' }))
      .not.toBeInTheDocument();
  });

  it('생성이 실패하면 모달과 입력을 유지하고 서버 문구를 보인다', async () => {
    stubCreate({ createStatus: 400, createDetail: ASSIGNEE_ERROR });
    const { screen } = await openPage();
    await openDialog(screen);
    await screen.getByLabelText('이름').fill('로그인 흐름');
    await pickHaneul(screen);
    await screen.getByRole('button', { name: '만들기' }).click();
    await expect
      .element(screen.getByRole('dialog', { name: '새 QA 건' }))
      .toBeVisible();
    await expect
      .element(screen.getByLabelText('이름'))
      .toHaveValue('로그인 흐름');
    await expect
      .element(screen.getByRole('alert'))
      .toHaveTextContent(ASSIGNEE_ERROR);
  });

  it('한글 조합 중 Enter로는 제출하지 않는다', async () => {
    const { calls } = stubCreate();
    const { screen } = await openPage();
    await openDialog(screen);
    await screen.getByLabelText('이름').fill('로그인 흐름');
    await pickHaneul(screen);
    const name = screen.getByLabelText('이름').element();
    name.dispatchEvent(
      new CompositionEvent('compositionstart', { bubbles: true }),
    );
    name.dispatchEvent(
      new KeyboardEvent('keydown', {
        key: 'Enter',
        bubbles: true,
        isComposing: true,
      }),
    );
    expect(
      calls.filter((call) => call.method === HttpMethod.Post),
    ).toHaveLength(0);
    await expect
      .element(screen.getByRole('dialog', { name: '새 QA 건' }))
      .toBeVisible();
  });

  it('담당자 Popover는 잘리지 않고 키보드로 고르며 Esc가 먼저 닫는다', async () => {
    stubCreate();
    const { screen } = await openPage();
    await openDialog(screen);
    await screen.getByRole('button', { name: '담당자 추가' }).click();
    const listbox = screen.getByRole('listbox', { name: '담당자' });
    await expect.element(listbox).toBeVisible();
    const panel = listbox.element();
    const rect = panel.getBoundingClientRect();
    expect(rect.width).toBeGreaterThan(0);
    expect(rect.height).toBeGreaterThan(0);
    const hit = document.elementFromPoint(
      rect.left + rect.width / 2,
      rect.top + rect.height / 2,
    );
    expect(panel.contains(hit)).toBe(true);

    await userEvent.keyboard('{ArrowDown}{Enter}');
    await screen.getByLabelText('담당 하늘').hover();
    await expect
      .element(screen.getByRole('button', { name: '하늘 담당에서 빼기' }))
      .toBeVisible();

    await userEvent.keyboard('{Escape}');
    await expect.element(listbox).not.toBeInTheDocument();
    await expect
      .element(screen.getByRole('dialog', { name: '새 QA 건' }))
      .toBeVisible();
    await userEvent.keyboard('{Escape}');
    await expect
      .element(screen.getByRole('dialog', { name: '새 QA 건' }))
      .not.toBeInTheDocument();
  });
});
