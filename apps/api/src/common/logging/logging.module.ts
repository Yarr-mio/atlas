import { Module } from '@nestjs/common';
import { LoggerModule } from 'nestjs-pino';
import { randomUUID } from 'node:crypto';
import { ENV } from '@/common/env/env.module.ts';
import type { Env } from '@/common/env/env.ts';

/** 요청 로그에 남기지 않는 값: 세션 쿠키 · 토큰 · 웹훅 서명 · GitHub가 돌려준 인가 코드와 state */
const REDACT_PATHS = [
  'req.headers.cookie',
  'req.headers.authorization',
  'req.headers["x-hub-signature-256"]',
  'req.query.code',
  'req.query.state',
  'res.headers.location',
  'res.headers["set-cookie"]',
];

/** 주소에 실려 오는 인가 코드 · state */
const SECRET_QUERY = /([?&](?:code|state)=)[^&#]*/g;
const REDACTED_QUERY = '$1[Redacted]';

function withoutSecretQuery<T extends { url?: string }>(request: T): T {
  if (request.url !== undefined) {
    request.url = request.url.replace(SECRET_QUERY, REDACTED_QUERY);
  }
  return request;
}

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
          serializers: { req: withoutSecretQuery },
        },
      }),
    }),
  ],
})
export class LoggingModule {}
