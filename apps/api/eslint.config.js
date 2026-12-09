import { nest } from '@polaris/config/eslint/nest';

/** infra 밖에서는 테넌트 범위 입구(@/infra/prisma/index.ts)만 쓴다 (ERD E-2) */
const PRISMA_GATE = {
  regex: '^@/infra/prisma/(?!index\\.ts$)',
  message:
    '원본 Prisma 클라이언트 · 생성 코드는 src/infra/ 안에서만 쓴다(E-2). @/infra/prisma/index.ts의 Database(tenant · global)를 주입받아라.',
};

export default [
  { ignores: ['src/infra/prisma/generated/**'] },
  ...nest(import.meta.dirname),
  {
    files: ['src/**/*.ts'],
    ignores: ['src/infra/**'],
    rules: {
      'no-restricted-imports': ['error', { patterns: [PRISMA_GATE] }],
    },
  },
];
