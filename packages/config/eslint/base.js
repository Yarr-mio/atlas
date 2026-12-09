// @ts-check
import js from '@eslint/js';
import comments from '@eslint-community/eslint-plugin-eslint-comments/configs';
import tseslint from 'typescript-eslint';
import { PARENT_IMPORT, restrictedImports } from './restricted-imports.js';
import { polaris } from './rules/index.js';

const TEST_FILES = ['**/*.test.ts', '**/*.test.tsx', '**/test/**', 'e2e/**'];

/** 단일 책임 근사 상한 (임시값, 세팅 노트 "확인하지 못한 것") */
const LIMITS = {
  linesPerFile: 300,
  linesPerFunction: 60,
  complexity: 10,
  params: 4,
  depth: 3,
};

/** @type {import('eslint').Linter.RulesRecord} */
const BASE_RULES = {
  '@typescript-eslint/no-explicit-any': 'error',
  '@typescript-eslint/ban-ts-comment': [
    'error',
    { 'ts-expect-error': 'allow-with-description' },
  ],
  '@typescript-eslint/no-unused-vars': [
    'error',
    { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
  ],
  '@typescript-eslint/no-floating-promises': 'error',
  '@typescript-eslint/no-misused-promises': 'error',
  '@typescript-eslint/no-restricted-imports': restrictedImports([
    PARENT_IMPORT,
  ]),
  'no-magic-numbers': 'off',
  '@typescript-eslint/no-magic-numbers': [
    'error',
    {
      ignore: [0, 1, -1],
      ignoreEnums: true,
      ignoreTypeIndexes: true,
      ignoreNumericLiteralTypes: true,
      ignoreReadonlyClassProperties: true,
    },
  ],
  'max-lines': [
    'error',
    {
      max: LIMITS.linesPerFile,
      skipBlankLines: true,
      skipComments: true,
    },
  ],
  'max-lines-per-function': [
    'error',
    {
      max: LIMITS.linesPerFunction,
      skipBlankLines: true,
      skipComments: true,
    },
  ],
  complexity: ['error', LIMITS.complexity],
  'max-params': ['error', LIMITS.params],
  'max-depth': ['error', LIMITS.depth],
  '@eslint-community/eslint-comments/require-description': [
    'error',
    { ignore: ['eslint-enable'] },
  ],
  '@eslint-community/eslint-comments/no-unlimited-disable': 'error',
  'polaris/no-magic-string-compare': 'error',
  'polaris/no-commented-code': 'error',
  'polaris/no-sensitive-log': 'error',
};

/**
 * 모든 패키지 공통 프리셋. 타입 기반 규칙 포함.
 * @param {string} tsconfigRootDir 패키지 루트 (eslint.config.js에서 import.meta.dirname)
 */
export function base(tsconfigRootDir) {
  return tseslint.config(
    { ignores: ['dist/**', 'coverage/**', '.turbo/**'] },
    js.configs.recommended,
    tseslint.configs.recommendedTypeChecked,
    comments.recommended,
    {
      plugins: { polaris },
      languageOptions: {
        parserOptions: { projectService: true, tsconfigRootDir },
      },
      linterOptions: { reportUnusedDisableDirectives: 'error' },
      rules: BASE_RULES,
    },
    {
      files: TEST_FILES,
      rules: {
        '@typescript-eslint/no-magic-numbers': 'off',
        'max-lines-per-function': 'off',
      },
    },
    {
      files: ['**/*.js'],
      extends: [tseslint.configs.disableTypeChecked],
    },
  );
}
