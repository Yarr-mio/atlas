import {
  QaBugIntent,
  QaBugStatus,
  type UpdateQaBugInput,
} from '@polaris/schema';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  BUG_PATH,
  bugDetail,
  DEV,
  stubBugDetail,
} from '@/routes/testing/qa-bug-stub';
import { PROJECT_PATH } from '@/routes/testing/qa-detail-stub';
import { renderAt } from '@/routes/testing/render-route';
import {
  type ApiCall,
  type ApiReply,
  HttpMethod,
} from '@/shared/testing/stub-api';
import { useViewport } from '@/shared/testing/viewport';

const LIST = `${PROJECT_PATH}/qa/bugs`;
const DETAIL = `${LIST}/BUG-12`;
const RESUME = { name: '이어서 작성' };
const DRAFT = {
  status: QaBugStatus.enum.drafting,
  assignee: null,
  assignedBy: null,
};

const bodyOf = (call: ApiCall) => call.body as UpdateQaBugInput;

/** 저장하면 보낸 제목과 상태로 바뀌는 서버 */
function stubDraft(detailError?: () => ApiReply | undefined) {
  return stubBugDetail(
    bugDetail(DRAFT),
    (item, call) => {
      if (call.method === HttpMethod.Get) {
        return item;
      }
      const { title, intent } = bodyOf(call);
      return {
        ...item,
        title,
        status:
          intent === QaBugIntent.enum.submit
            ? QaBugStatus.enum.awaiting_fix
            : item.status,
      };
    },
    detailError,
  );
}

const savedOf = (calls: readonly ApiCall[]) =>
  calls.filter(({ path }) => path === BUG_PATH).map(bodyOf);

afterEach(() => {
  vi.restoreAllMocks();
});

describe('주소로 연 버그 초안', () => {
  useViewport({ width: 1280, height: 800 });

  it('저장된 내용으로 작성 창을 열고, 임시 저장한 뒤 이어서 올린다', async () => {
    const calls = stubDraft();
    const { screen } = await renderAt(DETAIL);
    await screen.getByRole('button', RESUME).click();
    const dialog = screen.getByRole('dialog', { name: '버그 리포트' });
    const title = dialog.getByLabelText('제목');
    await expect.element(title).toHaveValue('동의 풀림');
    await title.fill('동의 풀림 재현');
    await dialog.getByRole('button', { name: '임시 저장' }).click();

    await expect.element(dialog).not.toBeInTheDocument();
    await expect
      .element(screen.getByRole('heading', { name: '동의 풀림 재현' }))
      .toBeVisible();

    await screen.getByRole('button', RESUME).click();
    await expect.element(title).toHaveValue('동의 풀림 재현');
    await dialog.getByRole('button', { name: '올리기' }).click();
    await expect
      .element(screen.getByRole('button', RESUME))
      .not.toBeInTheDocument();
    expect(savedOf(calls).map(({ intent }) => intent)).toEqual([
      'draft',
      'submit',
    ]);
  });

  it('상세에서 저장한 초안을 목록에서 다시 열면 저장한 내용이 보인다', async () => {
    stubDraft();
    const { screen, router } = await renderAt(LIST);
    const dialog = screen.getByRole('dialog', { name: '버그 리포트' });
    const title = dialog.getByLabelText('제목');
    await screen.getByText('동의 풀림').click();
    await expect.element(title).toHaveValue('동의 풀림');

    router.history.push(DETAIL);
    await screen.getByRole('button', RESUME).click();
    await title.fill('동의 풀림 재현');
    await dialog.getByRole('button', { name: '임시 저장' }).click();
    await expect.element(dialog).not.toBeInTheDocument();

    router.history.push(LIST);
    await screen.getByText('동의 풀림 재현').click();
    await expect.element(title).toHaveValue('동의 풀림 재현');
  });

  it('작성 중에 상세를 다시 읽다 실패해도 입력한 내용이 남는다', async () => {
    let down = false;
    const calls = stubDraft(() => (down ? { status: 500 } : undefined));
    const { screen, router } = await renderAt(DETAIL);
    await screen.getByRole('button', RESUME).click();
    const title = screen.getByRole('dialog').getByLabelText('제목');
    await title.fill('쓰던 제목');

    down = true;
    await router.options.context.queryClient.invalidateQueries();
    down = false;
    await screen.getByRole('button', { name: '임시 저장' }).click();
    await expect
      .element(screen.getByRole('heading', { name: '쓰던 제목' }))
      .toBeVisible();
    expect(savedOf(calls).map((body) => body.title)).toEqual(['쓰던 제목']);
  });

  it.each([
    ['올라간 리포트', {}],
    ['장애 초안', { ...DRAFT, kind: 'incident' as const }],
    ['다른 사람이 쓴 초안', { ...DRAFT, createdBy: DEV }],
  ])('%s에는 이어서 작성이 없다', async (_name, extra) => {
    stubBugDetail(bugDetail(extra), (item) => item);
    const { screen } = await renderAt(DETAIL);
    await expect
      .element(screen.getByRole('heading', { name: '동의 풀림' }))
      .toBeVisible();
    await expect.element(screen.getByText('속성')).toBeVisible();
    await expect
      .element(screen.getByRole('button', RESUME))
      .not.toBeInTheDocument();
  });
});
