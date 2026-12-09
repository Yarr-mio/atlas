// @ts-check
import tseslint from 'typescript-eslint';
import { base } from './base.js';

/**
 * packages/schema 프리셋: API 이름 규칙(z.object 키 camelCase · z.enum 값 snake_case)을 더한다.
 * 다른 패키지의 내부용 Zod 스키마(환경 변수 등)에는 걸지 않는다.
 * @param {string} packageRoot
 */
export function schema(packageRoot) {
  return tseslint.config(...base(packageRoot), {
    rules: { 'polaris/zod-naming': 'error' },
  });
}
