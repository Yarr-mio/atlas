import { Module } from '@nestjs/common';
import { LoggerModule } from 'nestjs-pino';
import { randomUUID } from 'node:crypto';
import { ENV } from '@/common/env/env.module.ts';
import type { Env } from '@/common/env/env.ts';

/** 요청 로그에 남기지 않는 값: 세션 쿠키 · 토큰 */
const REDACT_PATHS = [
  'req.headers.cookie',
  'req.headers.authorization',
  'res.headers["set-cookie"]',
];

/** pino 구조화 로그. 요청마다 UUID 요청 ID를 붙이고 problem 응답 instance에 쓴다 */
@Module({
  imports: [
    LoggerModule.forRootAsync({
      inject: [ENV],
      useFactory: (env: Env) => ({
        pinoHttp: {
          level: env.LOG_LEVEL,
          genReqId: () => randomUUID(),
          redact: REDACT_PATHS,
        },
      }),
    }),
  ],
})
export class LoggingModule {}
