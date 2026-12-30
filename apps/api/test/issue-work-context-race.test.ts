import { ErrorCode } from '@polaris/schema';
import { afterAll, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import { CONTAINER_TIMEOUT_MS } from './support/timeouts.ts';
import { createBranch } from './support/work-context-fixture.ts';
import {
  ATLAS,
  callWorkContext,
  linkedIssue,
  startWorkContextScene,
  type WorkContextScene,
} from './support/work-context-scene.ts';

/** 이슈 상세를 읽기 직전에 할 일. 그 사이 다른 사람이 지운 것을 흉내 낸다 */
const race = vi.hoisted(() => ({ beforeIssues: async () => {} }));

vi.mock(
  '@/modules/issue/issue-work-context-issues.ts',
  async (importOriginal) => {
    const actual =
      await importOriginal<
        typeof import('@/modules/issue/issue-work-context-issues.ts')
      >();
    return {
      ...actual,
      loadWorkContextIssues: async (
        ...args: Parameters<typeof actual.loadWorkContextIssues>
      ) => {
        await race.beforeIssues();
        return actual.loadWorkContextIssues(...args);
      },
    };
  },
);

const BRANCH = 'feat/race';

let scene: WorkContextScene;
let firstId: string;

const setDeletedAt = async (deletedAt: Date | null) => {
  await scene.testDb.db
    .tenant(scene.team.id)
    .issue.update({ where: { id: firstId }, data: { deletedAt } });
};

beforeAll(async () => {
  scene = await startWorkContextScene();
  const { id: branchId } = await createBranch(scene.atlas, BRANCH);
  firstId = (await linkedIssue(scene, branchId, 1)).id;
  await linkedIssue(scene, branchId, 2);
}, CONTAINER_TIMEOUT_MS);

beforeEach(async () => {
  await setDeletedAt(null);
  race.beforeIssues = () => setDeletedAt(new Date());
});

afterAll(() => scene.stop());

it('조회하는 사이에 지워진 이슈는 진행 기록에서도 빠진다', async () => {
  const { body } = await callWorkContext(scene, {
    branch: BRANCH,
    projectKey: ATLAS,
  });
  expect(body.issues.map(({ issue }) => issue.key)).toEqual(['ATLAS-2']);
  const summaries = [...body.recentUpdates, body.lastHandoff].map(
    (update) => update?.summary,
  );
  expect(summaries).not.toContain('progress 1');
  expect(summaries).not.toContain('handoff 1');
  expect(summaries).toContain('handoff 2');
});

it('issueKey로 부른 이슈가 그 사이에 지워지면 없는 이슈로 답한다', async () => {
  const result = await callWorkContext<{ code: string }>(scene, {
    issueKey: 'ATLAS-1',
  });
  expect(result.isError).toBe(true);
  expect(result.body.code).toBe(ErrorCode.RequestNotFound);
});
