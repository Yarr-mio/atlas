import type { NestExpressApplication } from '@nestjs/platform-express';

const TRUST_PROXY_SETTING = 'trust proxy';
const NO_PROXY = 0;

/**
 * 요청자 IP(`req.ip`)를 정할 때 믿을 프록시 수. 0이면 `X-Forwarded-For`를 무시한다.
 * 실제보다 크게 잡으면 요청자가 지어낸 IP를 믿게 되므로 앞에 있는 프록시 수와 똑같이 맞춘다
 */
export function configureTrustProxy(
  app: NestExpressApplication,
  hops: number = NO_PROXY,
): void {
  app.set(TRUST_PROXY_SETTING, hops);
}
