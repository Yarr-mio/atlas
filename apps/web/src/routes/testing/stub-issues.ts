import { OWNER_SHELL } from '@/routes/testing/render-route';
import { fakeCommonDocs, replyDevDocs } from '@/shared/testing/fake-dev-docs';
import { fakeIssues, replyIssues } from '@/shared/testing/fake-issues';
import { fakeProjects, readProjects } from '@/shared/testing/fake-projects';
import { stubShellApi } from '@/shared/testing/fake-shell';
import { type ApiCall, HttpMethod } from '@/shared/testing/stub-api';

export const PROJECT_PATH = '/w/polaris/p/ATLAS';
const TEAM_PATH = '/workspaces/polaris';
const LINK_TARGETS = '/link-targets';
const ISSUES = '/issues';
const TEAM = {
  id: '0193a000-0000-7000-8000-0000000000aa',
  slug: 'polaris',
  name: 'Polaris 팀',
  role: 'owner' as const,
};

/** 이슈 화면이 부르는 API(앱 틀 · 이슈 · 개발 문서 · 기획 후보)를 메모리로 답한다 */
export function stubIssues(
  /** 이슈 만들기의 답을 이것이 끝날 때까지 미룬다 */
  createGate: Promise<void> = Promise.resolve(),
) {
  const issues = fakeIssues();
  const common = fakeCommonDocs();
  const devDocs = { common, repositories: [], branches: [] };
  const projects = readProjects(fakeProjects());
  stubShellApi(OWNER_SHELL, (call: ApiCall) => {
    if (call.path === TEAM_PATH) {
      return { body: TEAM };
    }
    if (call.path.endsWith(LINK_TARGETS)) {
      return { body: { items: issues.detail.planning } };
    }
    if (call.method === HttpMethod.Post && call.path.endsWith(ISSUES)) {
      return createGate.then(() => replyIssues(issues, call) ?? {});
    }
    return (
      replyIssues(issues, call) ?? replyDevDocs(devDocs, call) ?? projects(call)
    );
  });
  return Object.assign(issues, { common });
}
