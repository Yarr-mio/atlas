import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  fakeIssue,
  replyIssues as replyBoard,
} from '@/shared/testing/fake-issue-board';
import { fakeCommonDocs, replyDevDocs } from '@/shared/testing/fake-dev-docs';
import {
  fakeIssues,
  replyIssues,
  seedIssue,
} from '@/shared/testing/fake-issues';
import { fakeProjects, readProjects } from '@/shared/testing/fake-projects';
import { stubShellApi } from '@/shared/testing/fake-shell';
import type { ApiCall } from '@/shared/testing/stub-api';
import { useViewport } from '@/shared/testing/viewport';
import { OWNER_SHELL, renderAt } from '@/routes/testing/render-route';

const TITLE = '채팅 API 재연결';

afterEach(() => {
  vi.restoreAllMocks();
});

/** 보드는 보드 가짜(features/issues), 상세는 공용 가짜(#310)가 답한다 */
function stub() {
  const board = {
    issues: [fakeIssue(1, 'todo', { title: TITLE })],
    labels: [],
  };
  const detail = fakeIssues();
  seedIssue(detail, 'ATLAS', { title: TITLE });
  const devDocs = { common: fakeCommonDocs(), repositories: [], branches: [] };
  const projects = readProjects(fakeProjects());
  stubShellApi(
    OWNER_SHELL,
    (call: ApiCall) =>
      replyBoard(board, call) ??
      replyIssues(detail, call) ??
      replyDevDocs(devDocs, call) ??
      projects(call),
  );
}

describe('이슈 보드 → 이슈 상세(E01 → W13-02)', () => {
  useViewport({ width: 1280, height: 800 });

  it('카드 제목을 누르면 그 이슈의 상세 화면(issues/ATLAS-1)으로 간다', async () => {
    stub();
    const { screen, router } = await renderAt('/w/polaris/p/ATLAS/issues');
    await screen.getByRole('link', { name: TITLE }).click();
    await expect
      .poll(() => router.state.location.pathname)
      .toBe('/w/polaris/p/ATLAS/issues/ATLAS-1');
    await expect
      .element(screen.getByRole('heading', { name: TITLE }))
      .toBeVisible();
  });
});
