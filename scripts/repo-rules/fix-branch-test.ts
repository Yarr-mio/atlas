import type { Violation } from './types.ts';

const FIX_BRANCH = /^fix\//;
const TEST_PATH = /(\.test\.tsx?$|(^|\/)test\/|^e2e\/)/;

export function checkFixBranchTest(
  branch: string,
  changedPaths: string[],
): Violation[] {
  if (!FIX_BRANCH.test(branch) || changedPaths.some((p) => TEST_PATH.test(p))) {
    return [];
  }
  return [
    {
      rule: 'fix-branch-test',
      message: `fix/ 브랜치(${branch})는 테스트 파일을 하나 이상 추가하거나 고쳐야 한다(T-2). 고친 버그가 다시 생기면 실패하는 테스트를 넣어라.`,
      files: [],
    },
  ];
}
