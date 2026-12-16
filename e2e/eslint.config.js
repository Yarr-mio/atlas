import { base } from '@polaris/config/eslint/base';

/** 이 패키지 전체가 E2E 테스트다: 테스트 파일 예외(숫자 · 함수 길이)를 모든 파일에 준다 */
export default [
  ...base(import.meta.dirname),
  {
    files: ['**/*.ts'],
    rules: {
      '@typescript-eslint/no-magic-numbers': 'off',
      'max-lines-per-function': 'off',
    },
  },
];
