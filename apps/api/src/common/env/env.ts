import { z } from 'zod';

const DEFAULT_PORT = 3000;
const DEFAULT_APP_ORIGIN = 'http://localhost:5173';
const LIST_SEPARATOR = ',';

/** 쉼표로 나눈 이메일 목록 → 소문자 배열 (빈 값은 버림) */
const EmailList = z
  .string()
  .default('')
  .transform((raw) =>
    raw
      .split(LIST_SEPARATOR)
      .map((email) => email.trim().toLowerCase())
      .filter((email) => email.length > 0),
  );

/** 비어 있으면 설정 안 함으로 본다 (.env.example의 빈 키) */
const OptionalText = z
  .string()
  .optional()
  .transform((value) => (value === '' ? undefined : value));

export const NodeEnv = z.enum(['development', 'test', 'production']);
export type NodeEnv = z.infer<typeof NodeEnv>;

/** 서버 시작 시 검증하는 환경 변수 (API 계약 R-9) */
export const EnvSchema = z.object({
  NODE_ENV: NodeEnv.default('development'),
  PORT: z.coerce.number().int().positive().default(DEFAULT_PORT),
  LOG_LEVEL: z
    .enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'])
    .default('info'),
  DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
  /** 사용자가 여는 웹 주소. API는 그 아래 /api로 프록시된다 */
  APP_ORIGIN: z.url().default(DEFAULT_APP_ORIGIN),
  GOOGLE_CLIENT_ID: OptionalText,
  GOOGLE_CLIENT_SECRET: OptionalText,
  GITHUB_CLIENT_ID: OptionalText,
  GITHUB_CLIENT_SECRET: OptionalText,
  /** 공개 가입 전 초대 없이 가입할 수 있는 이메일 (AC-8) */
  SIGNUP_ALLOWLIST: EmailList,
});

export type Env = z.infer<typeof EnvSchema>;

export function parseEnv(source: NodeJS.ProcessEnv): Env {
  const result = EnvSchema.safeParse(source);
  if (!result.success) {
    throw new Error(
      `환경 변수가 올바르지 않다. apps/api/.env.example을 보라.\n${z.prettifyError(result.error)}`,
    );
  }
  return result.data;
}
