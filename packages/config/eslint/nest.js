// @ts-check
import importX from 'eslint-plugin-import-x';
import { createTypeScriptImportResolver } from 'eslint-import-resolver-typescript';
import globals from 'globals';
import tseslint from 'typescript-eslint';
import { base } from './base.js';
import { PARENT_IMPORT, restrictedImports } from './restricted-imports.js';

const ADAPTERS = [
  'src/mcp/**',
  'src/collab/**',
  'src/events/**',
  '**/*.controller.ts',
];
const INFRA = ['src/infra/**'];

const RAW_SQL = [
  {
    selector:
      'CallExpression[callee.property.name=/^\\$(queryRaw|executeRaw)/]',
    message:
      '원시 SQL은 src/infra/ 안에서만 쓴다(R-8). infra에 함수로 만들고 서비스에서 호출하라.',
  },
  {
    selector:
      'TaggedTemplateExpression[tag.property.name=/^\\$(queryRaw|executeRaw)/]',
    message:
      '원시 SQL은 src/infra/ 안에서만 쓴다(R-8). infra에 함수로 만들고 서비스에서 호출하라.',
  },
];

const TRANSACTION = {
  selector: "CallExpression[callee.property.name='$transaction']",
  message:
    '트랜잭션은 모듈 서비스에서만 연다(R-8). 어댑터 · 컨트롤러는 서비스 메서드 하나를 호출하라.',
};

const THROW_ERROR = {
  selector: "ThrowStatement > NewExpression[callee.name='Error']",
  message:
    '서비스는 throw new Error를 쓰지 않는다(L-1). AppError(코드 · 상태 포함)를 던져 problem 응답으로 바뀌게 하라.',
};

const RAW_PRISMA = {
  name: '@prisma/client',
  message:
    '테넌트 범위가 없는 원본 Prisma 클라이언트는 src/infra/에서만 쓴다(R-8). infra의 테넌트 범위 클라이언트를 주입받아라.',
  allowTypeImports: true,
};

const ADAPTER_PRISMA = {
  regex: '^(@prisma/client|@/infra/prisma)(/|$)',
  message:
    '어댑터(mcp · collab · events · controller)는 Prisma를 직접 쓰지 않는다(F-3). 모듈 서비스를 호출하라.',
};

/**
 * apps/api 프리셋.
 * @param {string} appRoot
 */
export function nest(appRoot) {
  return tseslint.config(
    ...base(appRoot),
    {
      languageOptions: { globals: globals.node },
      plugins: { 'import-x': importX },
      settings: {
        'import-x/resolver-next': [
          createTypeScriptImportResolver({ project: appRoot }),
        ],
      },
      rules: {
        'no-console': 'error',
        'import-x/no-cycle': 'error',
        '@typescript-eslint/no-restricted-imports': restrictedImports(
          [PARENT_IMPORT],
          [RAW_PRISMA],
        ),
        'no-restricted-syntax': ['error', ...RAW_SQL],
      },
    },
    {
      files: ADAPTERS,
      rules: {
        '@typescript-eslint/no-restricted-imports': restrictedImports([
          PARENT_IMPORT,
          ADAPTER_PRISMA,
        ]),
        'no-restricted-syntax': ['error', ...RAW_SQL, TRANSACTION],
      },
    },
    {
      files: ['**/*.controller.ts'],
      rules: { 'polaris/controller-zod-dto': 'error' },
    },
    {
      files: ['**/*.service.ts'],
      rules: {
        'no-restricted-syntax': ['error', ...RAW_SQL, THROW_ERROR],
      },
    },
    {
      files: INFRA,
      rules: {
        '@typescript-eslint/no-restricted-imports': restrictedImports([
          PARENT_IMPORT,
        ]),
        'no-restricted-syntax': 'off',
      },
    },
  );
}
