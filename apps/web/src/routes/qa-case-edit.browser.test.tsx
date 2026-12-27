import { afterEach, describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import {
  HANEUL,
  LOGIN_TARGET,
  SEOYEON,
  TREE,
} from '@/routes/testing/qa-case-edit-fixture';
import {
  type DetailStub,
  PROJECT_PATH,
  qaCase,
  stubQa,
} from '@/routes/testing/qa-detail-stub';
import { renderAt } from '@/routes/testing/render-route';
import { HttpMethod } from '@/shared/testing/stub-api';
import { useViewport } from '@/shared/testing/viewport';

const permission = vi.hoisted(() => ({ canEdit: true }));
vi.mock('@/features/qa/hooks/use-can-edit-qa', () => ({
  useCanEditQa: () => permission.canEdit,
}));

const NAME = '공고 저장 흐름';
const HEADING = `QA-3 ${NAME}`;
const SAVE_ERROR = '담당자는 같은 팀 멤버여야 합니다.';

async function openDetail(stub: DetailStub = {}) {
  const calls = stubQa({
    item: qaCase(3, NAME),
    members: [HANEUL, SEOYEON],
    targets: [LOGIN_TARGET],
    tree: TREE,
    ...stub,
  });
  const { screen } = await renderAt(`${PROJECT_PATH}/qa/QA-3`);
  await expect
    .element(screen.getByRole('heading', { name: HEADING }))
    .toBeVisible();
  const patches = () =>
    calls
      .filter((call) => call.method === HttpMethod.Patch)
      .map((call) => call.body);
  return { screen, patches };
}

async function openEdit(stub?: DetailStub) {
  const opened = await openDetail(stub);
  await opened.screen
    .getByRole('button', { name: '수정', exact: true })
    .click();
  const dialog = opened.screen.getByRole('dialog', { name: 'QA 건 수정' });
  await expect.element(dialog.getByLabelText('담당 하늘')).toBeVisible();
  return {
    ...opened,
    dialog,
    save: dialog.getByRole('button', { name: '저장', exact: true }),
  };
}

afterEach(() => {
  permission.canEdit = true;
  vi.restoreAllMocks();
});

describe('QA 건 수정', () => {
  useViewport({ width: 1280, height: 800 });

  it('지금 값을 채우고 바꾼 칸만 저장해 상세에 보인다', async () => {
    const { screen, dialog, save, patches } = await openEdit();
    await expect.element(dialog.getByLabelText('이름')).toHaveValue(NAME);
    await expect
      .element(dialog.getByLabelText('마감'))
      .toHaveValue('2026-12-10');
    await expect
      .element(dialog.getByLabelText('빌드'))
      .toHaveValue('1.4.0 (412)');
    await expect
      .element(dialog.getByLabelText('feat/login', { exact: true }))
      .toBeVisible();

    await dialog.getByLabelText('이름').fill('회원가입 흐름');
    await dialog.getByLabelText('마감').fill('');
    await dialog.getByLabelText('빌드').fill('');
    await dialog.getByRole('radio', { name: '가벼운 건' }).click();
    await save.click();

    await expect.element(dialog).not.toBeInTheDocument();
    await expect
      .element(screen.getByRole('heading', { name: 'QA-3 회원가입 흐름' }))
      .toBeVisible();
    expect(patches()).toEqual([
      { name: '회원가입 흐름', scale: 'light', dueOn: null, build: null },
    ]);
  });

  it('담당자와 테스트 대상을 더하면 기존 값과 함께 저장한다', async () => {
    const { dialog, save, patches } = await openEdit();
    await dialog.getByRole('button', { name: '담당자 추가' }).click();
    await dialog.getByRole('option', { name: '서연 Admin' }).click();
    await userEvent.keyboard('{Escape}');
    await dialog.getByRole('button', { name: '테스트 대상 추가' }).click();
    await dialog.getByRole('option', { name: 'FR-01 · 로그인' }).click();
    await userEvent.keyboard('{Escape}');
    await save.click();

    await expect.element(dialog).not.toBeInTheDocument();
    expect(patches()).toEqual([
      {
        assigneeIds: [HANEUL.userId, SEOYEON.userId],
        targets: [
          {
            documentId: LOGIN_TARGET.documentId,
            itemKey: LOGIN_TARGET.itemKey,
          },
        ],
      },
    ]);
  });

  it('브랜치를 더해도 담당자를 바꾸지 않고 이미 저장된 이름은 후보에서 뺀다', async () => {
    const { dialog, save, patches } = await openEdit({
      item: qaCase(3, NAME, { refs: ['1차 기획서'] }),
    });
    const add = dialog.getByRole('button', {
      name: '개발 문서 · 브랜치 추가',
    });
    await add.click();
    const branch = dialog.getByRole('option', { name: 'feat/login' });
    await branch.click();
    await expect.element(branch).not.toBeInTheDocument();
    await userEvent.keyboard('{Escape}');
    await expect
      .element(dialog.getByLabelText('담당 서연'))
      .not.toBeInTheDocument();
    await save.click();
    await expect.element(dialog).not.toBeInTheDocument();
    expect(patches()).toEqual([{ refs: ['1차 기획서', 'feat/login'] }]);
  });

  it('저장된 브랜치는 후보에 다시 나오지 않는다', async () => {
    const { dialog } = await openEdit();
    await dialog
      .getByRole('button', { name: '개발 문서 · 브랜치 추가' })
      .click();
    await expect.element(dialog.getByLabelText('개발 문서 찾기')).toBeVisible();
    await expect
      .element(dialog.getByRole('option', { name: 'feat/login' }))
      .not.toBeInTheDocument();
  });

  it('이름이나 담당자가 비면 저장할 수 없다', async () => {
    const { dialog, save } = await openEdit();
    await dialog.getByLabelText('이름').fill('  ');
    await expect.element(save).toBeDisabled();
    await dialog.getByLabelText('이름').fill(NAME);
    await expect.element(save).toBeEnabled();
    await dialog.getByLabelText('담당 하늘').hover();
    await dialog.getByRole('button', { name: '하늘 담당에서 빼기' }).click();
    await expect.element(save).toBeDisabled();
  });

  it('바꾼 것이 없으면 요청 없이 닫는다', async () => {
    const { dialog, save, patches } = await openEdit();
    await save.click();
    await expect.element(dialog).not.toBeInTheDocument();
    expect(patches()).toEqual([]);
  });

  it('저장에 실패하면 입력을 남기고 서버 문구를 보인다', async () => {
    const { dialog, save } = await openEdit({ patchError: SAVE_ERROR });
    await dialog.getByLabelText('이름').fill('회원가입 흐름');
    await save.click();
    await expect
      .element(dialog.getByRole('alert'))
      .toHaveTextContent(SAVE_ERROR);
    await expect
      .element(dialog.getByLabelText('이름'))
      .toHaveValue('회원가입 흐름');
  });

  it('qa.edit 권한이 없으면 수정 버튼이 없다', async () => {
    permission.canEdit = false;
    const { screen } = await openDetail();
    await expect
      .element(screen.getByRole('button', { name: '수정', exact: true }))
      .not.toBeInTheDocument();
  });
});
