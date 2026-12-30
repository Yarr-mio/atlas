import { afterAll, beforeAll, expect, it } from 'vitest';
import { CONTAINER_TIMEOUT_MS } from './support/timeouts.ts';
import { createBranch, createDoc } from './support/work-context-fixture.ts';
import {
  ATLAS,
  callWorkContext,
  linkedIssue,
  startWorkContextScene,
  type WorkContextScene,
} from './support/work-context-scene.ts';

/** 이슈 다섯 개가 이어진 브랜치의 호출당 상한(인증 포함) */
const MAX_QUERIES = 35;
/** 이슈 수와 상관없는 흔들림(토큰 마지막 사용 시각 기록) */
const QUERY_SLACK = 2;

let scene: WorkContextScene;

beforeAll(async () => {
  scene = await startWorkContextScene();
}, CONTAINER_TIMEOUT_MS);

afterAll(() => scene.stop());

it('get_work_context의 SQL 수는 브랜치에 이어진 이슈가 늘어도 그대로다', async () => {
  const { atlas, counter } = scene;
  const queries: number[] = [];
  let number = 0;
  for (const size of [1, 5, 10]) {
    const branch = `feat/size-${size}`;
    const { id: branchId } = await createBranch(atlas, branch);
    await createDoc(atlas, `설계 ${size}`, { branchId });
    for (let index = 0; index < size; index += 1) {
      number += 1;
      await linkedIssue(scene, branchId, number);
    }
    const call = async () => {
      const args = { branch, projectKey: ATLAS };
      const { body } = await callWorkContext(scene, args);
      expect(body.issues).toHaveLength(size);
    };
    await call();
    queries.push(await counter.during(call));
  }
  const [one = 0, five = 0, ten = 0] = queries;
  expect(one).toBeGreaterThan(0);
  expect(five).toBeLessThanOrEqual(MAX_QUERIES);
  expect(ten).toBeLessThanOrEqual(one + QUERY_SLACK);
});
