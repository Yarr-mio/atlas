// @ts-check

/**
 * @typedef {{ regex: string, message: string, allowTypeImports?: boolean }} ImportPattern
 * @typedef {{ name: string, message: string, allowTypeImports?: boolean }} ImportPath
 */

/** @type {ImportPattern} */
export const PARENT_IMPORT = {
  regex: '^\\.\\./',
  message:
    '상대 경로 ../ import는 금지다(F-4). 앱 안은 @/ 별칭, 다른 패키지는 @polaris/<이름>으로 import하라.',
};

/**
 * no-restricted-imports 옵션을 만든다. 같은 파일에 여러 설정이 겹치면 마지막 것만 적용되므로
 * 폴더별 설정은 필요한 패턴을 모두 넘겨야 한다.
 * @param {ImportPattern[]} patterns
 * @param {ImportPath[]} [paths]
 * @returns {['error', { patterns: ImportPattern[], paths: ImportPath[] }]}
 */
export function restrictedImports(patterns, paths = []) {
  return ['error', { patterns, paths }];
}
