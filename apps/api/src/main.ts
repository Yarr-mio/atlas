import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Logger } from 'nestjs-pino';
import { AppModule } from '@/app.module.ts';
import { ENV } from '@/common/env/env.module.ts';
import type { Env } from '@/common/env/env.ts';
import { configureHttpBodyLimits } from '@/common/http/body-limit.ts';
import { configureTrustProxy } from '@/common/http/trust-proxy.ts';
import { shutDownOnSignals } from '@/common/shutdown.ts';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    bufferLogs: true,
    // 열린 SSE · 웹소켓이 있으면 HTTP 서버가 닫히지 않아 종료가 끝나지 않는다
    forceCloseConnections: true,
  });
  configureHttpBodyLimits(app);
  app.useLogger(app.get(Logger));
  const env = app.get<symbol, Env>(ENV);
  configureTrustProxy(app, env.TRUST_PROXY_HOPS);
  shutDownOnSignals(app);
  await app.listen(env.PORT);
}

void bootstrap();
