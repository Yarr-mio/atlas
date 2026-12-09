import { z } from 'zod';

const DEFAULT_PORT = 3000;

/** 서버 시작 시 검증하는 환경 변수 (API 계약 R-9) */
export const EnvSchema = z.object({
  PORT: z.coerce.number().int().positive().default(DEFAULT_PORT),
  LOG_LEVEL: z
    .enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'])
    .default('info'),
  DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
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
