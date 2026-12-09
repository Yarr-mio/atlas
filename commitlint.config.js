const TYPES = ['feat', 'fix', 'refactor', 'chore', 'docs', 'test', 'remove'];
const HANGUL = /[가-힣]/;

/** @type {import('@commitlint/types').UserConfig} */
export default {
  extends: ['@commitlint/config-conventional'],
  plugins: [
    {
      rules: {
        'subject-hangul': ({ subject }) => [
          subject !== null && HANGUL.test(subject),
          'PR 제목은 `prefix: 한국어 제목` 형식이다(G-1). 제목을 한국어로 써라.',
        ],
      },
    },
  ],
  rules: {
    'type-enum': [2, 'always', TYPES],
    'subject-case': [0],
    'subject-hangul': [2, 'always'],
  },
};
