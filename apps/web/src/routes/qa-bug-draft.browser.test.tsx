import type { QaBugDetail } from '@polaris/schema';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import {
  BUG_PATH,
  BUG_SEQ_PATH,
  bugDetail,
  stubBugDetail,
} from '@/routes/testing/qa-bug-stub';
import {
  MEMBERS_PATH,
  PROJECT_PATH,
  SHELL,
  TEAM,
  TEAM_PATH,
} from '@/routes/testing/qa-detail-stub';
import { renderAt } from '@/routes/testing/render-route';
import { HttpStatus } from '@/shared/api-client';
import { fakeProjects, readProjects } from '@/shared/testing/fake-projects';
import { stubShellApi } from '@/shared/testing/fake-shell';
import {
  type ApiCall,
  type ApiReply,
  HttpMethod,
} from '@/shared/testing/stub-api';
import { useViewport } from '@/shared/testing/viewport';

const BUGS_PATH = '/workspaces/polaris/projects/ATLAS/qa-bugs';
const DETAIL = `${PROJECT_PATH}/qa/bugs/BUG-12`;
const OLD_STEPS = '예전 재현 절차';
const NEW_STEPS = '다른 탭에서 고친 재현 절차';
const TYPED = '작성 중인 재현 절차';
const SERVER_ERROR = 500;

/** 초안 한 건이 있는 목록 서버, edit은 다른 탭에서 저장한 것 */
function stubDraftList() {
  const projects = readProjects(fakeProjects());
  let item = bugDetail({ status: 'drafting', reproSteps: OLD_STEPS });
  const edit = (change: Partial<QaBugDetail>) => {
    item = { ...item, ...change };
  };
  const calls = stubShellApi(SHELL, (call: ApiCall): ApiReply => {
    if (call.path === BUG_PATH) {
      return { body: item };
    }
    if (call.path.startsWith(`${BUGS_PATH}?`)) {
      return { body: { items: [item] } };
    }
    const fixed: Record<string, unknown> = {
      [TEAM_PATH]: TEAM,
      [MEMBERS_PATH]: { items: [] },
    };
    return call.path in fixed ? { body: fixed[call.path] } : projects(call);
  });
  return { calls, edit };
}

/** 다른 창에 갔다 돌아옴, 화면이 상세를 다시 읽음 */
function returnToWindow() {
  window.dispatchEvent(new Event('visibilitychange'));
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('버그 리포트 초안과 작성 중 입력', () => {
  useViewport({ width: 1280, height: 800 });

  it('닫은 초안을 다른 곳에서 고친 뒤 다시 열면 고친 내용으로 열고 저장한다', async () => {
    const { calls, edit } = stubDraftList();
    const { screen } = await renderAt(`${PROJECT_PATH}/qa/bugs`);
    const dialog = screen.getByRole('dialog', { name: '버그 리포트' });
    const steps = dialog.getByLabelText('재현 절차');
    await screen.getByText('BUG-12').click();
    await expect.element(steps).toHaveValue(OLD_STEPS);
    await userEvent.keyboard('{Escape}');
    await expect.element(dialog).not.toBeInTheDocument();

    edit({ reproSteps: NEW_STEPS });
    await screen.getByText('BUG-12').click();
    await expect.element(steps).toHaveValue(NEW_STEPS);
    await dialog.getByRole('button', { name: '임시 저장' }).click();
    await expect.element(dialog).not.toBeInTheDocument();
    const saved = calls.find(({ method }) => method === HttpMethod.Patch);
    expect(saved?.path).toBe(BUG_PATH);
    expect(saved?.body).toMatchObject({ reproSteps: NEW_STEPS });
  });

  it('입력 중에 상세를 다시 읽다 실패해도 입력이 남고 저장된다', async () => {
    let failing = false;
    const calls = stubBugDetail(
      bugDetail({ reproSteps: OLD_STEPS }),
      (item) => ({ ...item, reproSteps: TYPED }),
      () =>
        failing
          ? { status: SERVER_ERROR, body: { detail: '조회 실패' } }
          : undefined,
    );
    const { screen } = await renderAt(DETAIL);
    await screen.getByRole('button', { name: '본문 고치기' }).click();
    const dialog = screen.getByRole('dialog', { name: '본문 고치기' });
    const steps = dialog.getByLabelText('재현 절차');
    await steps.fill(TYPED);

    const reads = () =>
      calls.filter(({ path }) => path === BUG_SEQ_PATH).length;
    const before = reads();
    failing = true;
    // 두 번째 조회는 첫 실패가 화면에 반영된 뒤에만 나감
    await expect
      .poll(() => {
        returnToWindow();
        return reads();
      })
      .toBeGreaterThan(before + 1);
    await expect.element(steps).toHaveValue(TYPED);

    failing = false;
    await dialog.getByRole('button', { name: '저장' }).click();
    await expect.element(dialog).not.toBeInTheDocument();
    const saved = calls.find(({ path }) => path === `${BUG_PATH}/supplement`);
    expect(saved?.body).toMatchObject({ reproSteps: TYPED });
    await expect.element(screen.getByText(TYPED)).toBeVisible();
  });

  it('읽은 적이 없으면 오류를, 없는 리포트면 안내 화면을 보인다', async () => {
    let status: number = SERVER_ERROR;
    stubBugDetail(
      bugDetail(),
      (item) => item,
      () => ({ status, body: { detail: '조회 실패' } }),
    );
    const { screen } = await renderAt(DETAIL);
    await expect
      .element(screen.getByRole('alert'))
      .toHaveTextContent('조회 실패');
    status = HttpStatus.NotFound;
    returnToWindow();
    await expect
      .element(
        screen.getByRole('heading', { name: '이 문서를 볼 수 없습니다' }),
      )
      .toBeVisible();
  });
});
