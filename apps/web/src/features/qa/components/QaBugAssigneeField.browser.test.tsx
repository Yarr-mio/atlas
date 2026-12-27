import type { QaBugAssigneeOption } from '@polaris/schema';
import { QueryClientProvider } from '@tanstack/react-query';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-react';
import { QaBugReportDialog } from '@/features/qa/components/QaBugReportDialog';
import { emptyBugForm, type QaBugForm } from '@/features/qa/lib/bug-form';
import { createQueryClient } from '@/shared/query/query-client';
import { fakeProjects, readProjects } from '@/shared/testing/fake-projects';
import { stubShellApi } from '@/shared/testing/fake-shell';
import { type ApiCall, HttpMethod } from '@/shared/testing/stub-api';

const WS = 'polaris';
const KEY = 'ATLAS';
const BUGS_PATH = `/workspaces/${WS}/projects/${KEY}/qa-bugs`;
const SHELL = {
  me: { name: '하늘', email: 'haneul@example.com' },
  workspaces: [{ slug: WS, name: 'Polaris 팀', role: 'owner' as const }],
};
const JIEUN: QaBugAssigneeOption = {
  userId: '0193f6b0-0000-7000-8000-000000000003',
  name: '지은',
  fixCount: 0,
};
const LEFT_ID = '0193f6b0-0000-7000-8000-000000000009';

async function renderDialog(extra: Partial<QaBugForm> = {}) {
  const saves: ApiCall[] = [];
  const projects = readProjects(fakeProjects());
  stubShellApi(SHELL, (call: ApiCall) => {
    if (call.path.includes('/link-targets')) {
      return { body: { items: [] } };
    }
    if (call.path === `${BUGS_PATH}/assignee-options`) {
      return { body: { items: [JIEUN] } };
    }
    if (call.method === HttpMethod.Post && call.path === BUGS_PATH) {
      saves.push(call);
      return { status: 500, body: { detail: '저장 실패' } };
    }
    return projects(call);
  });
  const screen = await render(
    <QueryClientProvider client={createQueryClient()}>
      <QaBugReportDialog
        ws={WS}
        projectKey={KEY}
        projectId="0193a000-0000-7000-8000-0000000000p1"
        open
        initial={{
          ...emptyBugForm('bug'),
          title: '동의 풀림',
          featureArea: '홈',
          severity: 'major',
          ...extra,
        }}
        onClose={() => undefined}
      />
    </QueryClientProvider>,
  );
  const field = screen.getByRole('combobox', { name: '담당 개발자' });
  const submit = async () => {
    await screen.getByRole('button', { name: '올리기' }).click();
    await expect.poll(() => saves.length).toBe(1);
    return saves[0]?.body;
  };
  return { screen, field, submit };
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('작성 창의 담당 개발자', () => {
  it('고른 팀원을 담당으로 보낸다', async () => {
    const { screen, field, submit } = await renderDialog();
    await field.click();
    await screen.getByRole('option', { name: '지은' }).click();
    await expect.element(field).toHaveTextContent('지은');
    expect(await submit()).toMatchObject({ assigneeId: JIEUN.userId });
  });

  it('고르지 않아도 올릴 수 있다', async () => {
    const { field, submit } = await renderDialog();
    await expect.element(field).toHaveTextContent('지정 안 함');
    expect(await submit()).toMatchObject({ assigneeId: null });
  });

  it('초안의 담당이 팀에서 빠졌으면 알려 주고 비울 수 있다', async () => {
    const { screen, field, submit } = await renderDialog({
      assigneeId: LEFT_ID,
    });
    await expect.element(field).toHaveTextContent('팀에 없는 팀원');
    await field.click();
    await screen.getByRole('option', { name: '지정 안 함' }).click();
    expect(await submit()).toMatchObject({ assigneeId: null });
  });
});
