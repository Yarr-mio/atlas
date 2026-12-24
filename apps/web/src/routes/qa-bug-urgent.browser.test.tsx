import type { QaBugReport } from '@polaris/schema';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { bugDetail, stubBugDetail } from '@/routes/testing/qa-bug-stub';
import {
  MEMBERS_PATH,
  PROJECT_PATH,
  SHELL,
  TEAM,
  TEAM_PATH,
} from '@/routes/testing/qa-detail-stub';
import { renderAt } from '@/routes/testing/render-route';
import { fakeProjects, readProjects } from '@/shared/testing/fake-projects';
import { stubShellApi } from '@/shared/testing/fake-shell';
import { type ApiCall, HttpMethod } from '@/shared/testing/stub-api';
import { useViewport } from '@/shared/testing/viewport';

const BUGS_PATH = '/workspaces/polaris/projects/ATLAS/qa-bugs';
const DETAIL = `${PROJECT_PATH}/qa/bugs/BUG-12`;

function stubList(items: readonly unknown[]): ApiCall[] {
  const projects = readProjects(fakeProjects());
  return stubShellApi(SHELL, (call: ApiCall) => {
    if (call.path === TEAM_PATH) {
      return { body: TEAM };
    }
    if (call.path === MEMBERS_PATH) {
      return { body: { items: [] } };
    }
    if (call.path === BUGS_PATH && call.method === HttpMethod.Post) {
      return { status: 201, body: bugDetail({ status: 'drafting' }) };
    }
    return call.path.startsWith(BUGS_PATH)
      ? { body: { items } }
      : projects(call);
  });
}

function draftBody(calls: readonly ApiCall[]) {
  return calls.findLast(
    ({ method, path }) => method === HttpMethod.Post && path === BUGS_PATH,
  )?.body as Pick<QaBugReport, 'urgent'> | undefined;
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('버그 리포트 긴급 표시', () => {
  useViewport({ width: 1280, height: 800 });

  it('목록에서 긴급만 아이콘과 빨간 제목으로 보인다', async () => {
    stubList([
      bugDetail({ title: '버그버그', urgent: true }),
      bugDetail({
        id: '0193f6b0-0000-7000-8000-0000000000b2',
        title: '일반 버그',
      }),
    ]);
    const { screen } = await renderAt(`${PROJECT_PATH}/qa/bugs`);
    const urgent = screen.getByText('긴급: 버그버그');
    await expect.element(urgent).toBeVisible();
    const plain = screen.getByText('일반 버그');
    const color = (element: Element) => getComputedStyle(element).color;
    expect(color(urgent.element())).not.toBe(color(plain.element()));
    expect(urgent.element().parentElement?.querySelector('svg')).not.toBeNull();
  });

  it('작성 모달에서 고른 긴급을 보내고 개선 제안에는 없다', async () => {
    const calls = stubList([]);
    const { screen } = await renderAt(`${PROJECT_PATH}/qa/bugs`);
    await screen.getByRole('button', { name: '새 리포트' }).click();
    const dialog = screen.getByRole('dialog');
    const urgent = dialog.getByRole('checkbox', { name: '긴급' });
    await expect.element(urgent).not.toBeChecked();
    await urgent.click();
    await dialog.getByLabelText('제목').fill('버그버그');
    await dialog.getByRole('radio', { name: '개선 제안' }).click();
    await expect.element(urgent).not.toBeInTheDocument();
    await dialog.getByRole('radio', { name: '버그', exact: true }).click();
    await expect.element(urgent).toBeChecked();
    await dialog.getByRole('button', { name: '임시 저장' }).click();
    await expect.poll(() => draftBody(calls)?.urgent).toBe(true);
  });

  it('상세 제목 옆에 긴급 라벨을 보인다', async () => {
    stubBugDetail(bugDetail({ urgent: true }), (item) => item);
    const { screen } = await renderAt(DETAIL);
    await expect
      .element(screen.getByRole('heading', { name: '동의 풀림' }))
      .toBeVisible();
    await expect
      .element(screen.getByText('긴급', { exact: true }))
      .toBeVisible();
  });
});
