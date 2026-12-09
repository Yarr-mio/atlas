// @ts-check
import { noCommentedCode } from './no-commented-code.js';
import { ruleTester } from './rule-tester.js';

ruleTester.run('no-commented-code', noCommentedCode, {
  valid: [
    '// 단일 책임 근사 상한 (임시값)\nconst a = b;',
    '// TODO: 테넌트 범위 확인\nconst a = b;',
    '// e.g. foo\nconst a = b;',
    '// re-render 막기\nconst a = b;',
    '// see https://example.com\nconst a = b;',
    '/** @param {string} value 설명 */\nfunction f(value) {}',
    '/// <reference types="vite/client" />',
    '// prettier-ignore\nconst a = b;',
    '/* global window */\nconst a = b;',
    '// @ts-expect-error 라이브러리 타입 누락\nfoo();',
    '/* 여러 줄\n   설명 */\nconst a = b;',
  ],
  invalid: [
    {
      code: '// const total = sum(items);\nconst a = b;',
      errors: [{ messageId: 'commented' }],
    },
    {
      code: '// foo(bar);\nconst a = b;',
      errors: [{ messageId: 'commented' }],
    },
    {
      code: '// if (ready) {\n//   start();\n// }\nconst a = b;',
      errors: [{ messageId: 'commented' }],
    },
    {
      code: '// 이전 구현\n// return legacy(input);\nconst a = b;',
      errors: [{ messageId: 'commented' }],
    },
    {
      code: '/* type Old = { id: string } */\nconst a = b;',
      errors: [{ messageId: 'commented' }],
    },
  ],
});
