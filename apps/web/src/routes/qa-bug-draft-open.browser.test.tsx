import { afterEach, describe, expect, it, vi } from 'vitest';
import { BUG_PATH, bugDetail } from '@/routes/testing/qa-bug-stub';
import {
  LIST_PATH,
  MEMBERS_PATH,
  PROJECT_PATH,
  qaCase,
  SHELL,
  TEAM,
  TEAM_PATH,
} from '@/routes/testing/qa-detail-stub';
import { renderAt } from '@/routes/testing/render-route';
import { fakeProjects, readProjects } from '@/shared/testing/fake-projects';
import { stubShellApi } from '@/shared/testing/fake-shell';
import type { ApiCall, ApiReply } from '@/shared/testing/stub-api';
import { useViewport } from '@/shared/testing/viewport';

const BUGS_QUERY = '/workspaces/polaris/projects/ATLAS/qa-bugs?';
const STEPS = '서버에 저장된 재현 절차';
const TYPED = '작성 중인 재현 절차';
const READ_FAILED: ApiReply = { status: 500, body: { detail: '조회 실패' } };
const DIALOG = { name: '버그 리포트' };
const PAGES: [string, string][] = [
  ['버그 리포트 목록', `${PROJECT_PATH}/qa/bugs`],
  ['QA 건 상세의 버그 리포트 탭', `${PROJECT_PATH}/qa/QA-3?tab=bugs`],
];

/** 내 초안 한 건이 있는 서버, failing이면 초안 조회만 실패 */
function stubDraft({ failing }: { failing: boolean }) {
  const projects = readProjects(fakeProjects());
  const draft = bugDetail({ status: 'drafting', reproSteps: STEPS });
  const server = { failing };
  const fixed: Record<string, unknown> = {
    [TEAM_PATH]: TEAM,
    [MEMBERS_PATH]: { items: [] },
    [`${LIST_PATH}/by-seq/3`]: qaCase(3, '회원가입 흐름'),
  };
  const calls = stubShellApi(SHELL, (call: ApiCall): ApiReply => {
    if (call.path === BUG_PATH) {
      return server.failing ? READ_FAILED : { body: draft };
    }
    if (call.path.startsWith(BUGS_QUERY)) {
      return { body: { items: [draft] } };
    }
    return call.path in fixed ? { body: fixed[call.path] } : projects(call);
  });
  const reads = (path: string) =>
    calls.filter((call) => call.path.startsWith(path)).length;
  /** 다른 창에 갔다 와서 다시 읽기, 두 번째 조회는 첫 응답이 반영된 뒤에만 나감 */
  const reread = async (path: string) => {
    const before = reads(path);
    await expect
      .poll(() => {
        window.dispatchEvent(new Event('visibilitychange'));
        return reads(path);
      })
      .toBeGreaterThan(before + 1);
  };
  return { server, reads, reread };
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe.each(PAGES)('%s에서 초안 열기', (_name, page) => {
  useViewport({ width: 1280, height: 800 });

  it('읽지 못하면 목록은 그대로 두고 알리며, 안내는 닫을 수 있다', async () => {
    stubDraft({ failing: true });
    const { screen } = await renderAt(page);
    await screen.getByText('BUG-12').click();
    const alert = screen.getByRole('alert');
    await expect.element(alert).toHaveTextContent('조회 실패');
    await expect.element(alert).toBeInViewport();
    await expect.element(screen.getByText('BUG-12')).toBeVisible();
    await expect
      .element(screen.getByRole('dialog', DIALOG))
      .not.toBeInTheDocument();

    await alert.getByRole('button', { name: '닫기' }).click();
    await expect.element(alert).not.toBeInTheDocument();
  });

  it('읽지 못한 뒤 다른 창에 갔다 와도 작성 창이 저절로 열리지 않는다', async () => {
    const { server, reads, reread } = stubDraft({ failing: true });
    const { screen } = await renderAt(page);
    await screen.getByText('BUG-12').click();
    await expect.element(screen.getByRole('alert')).toBeVisible();

    server.failing = false;
    await reread(BUGS_QUERY);
    await expect
      .element(screen.getByRole('dialog', DIALOG))
      .not.toBeInTheDocument();
    expect(reads(BUG_PATH)).toBe(1);
  });

  it('읽지 못한 초안을 다시 누르면 새로 읽어 열고 안내를 지운다', async () => {
    const { server, reads } = stubDraft({ failing: true });
    const { screen } = await renderAt(page);
    const row = screen.getByText('BUG-12');
    const alert = screen.getByRole('alert');
    await row.click();
    await expect.element(alert).toBeVisible();
    await row.click();
    await expect.poll(() => reads(BUG_PATH)).toBe(2);
    await expect.element(alert).toHaveTextContent('조회 실패');

    server.failing = false;
    await row.click();
    await expect
      .element(screen.getByRole('dialog', DIALOG).getByLabelText('재현 절차'))
      .toHaveValue(STEPS);
    await expect.element(alert).not.toBeInTheDocument();
  });

  it('열린 작성 창은 다시 읽기가 실패해도 입력이 남는다', async () => {
    const { server, reread } = stubDraft({ failing: false });
    const { screen } = await renderAt(page);
    await screen.getByText('BUG-12').click();
    const steps = screen
      .getByRole('dialog', DIALOG)
      .getByLabelText('재현 절차');
    await steps.fill(TYPED);

    server.failing = true;
    await reread(BUG_PATH);
    await expect.element(steps).toHaveValue(TYPED);
    await expect.element(screen.getByRole('alert')).not.toBeInTheDocument();
  });
});
