import { type KeyObject, sign } from 'node:crypto';
import { MINUTE_MS, SECOND_MS } from '@/common/time/durations.ts';

/** GitHub 상한 10분보다 짧게 둔다(시계가 어긋나도 넘지 않게) */
const LIFETIME_MINUTES = 9;
/** 서버 시계가 GitHub보다 빠를 때를 위해 발급 시각을 1분 앞당긴다(GitHub 권장) */
const CLOCK_DRIFT_MINUTES = 1;
const JWT_HEADER = { alg: 'RS256', typ: 'JWT' } as const;
const SIGN_ALGORITHM = 'RSA-SHA256';

function base64urlJson(value: unknown): string {
  return Buffer.from(JSON.stringify(value)).toString('base64url');
}

function epochSeconds(ms: number): number {
  return Math.floor(ms / SECOND_MS);
}

/** GitHub App 자신을 증명하는 짧은 토큰 */
export function createAppJwt(
  issuer: string,
  privateKey: KeyObject,
  now = Date.now(),
): string {
  const payload = {
    iss: issuer,
    iat: epochSeconds(now - CLOCK_DRIFT_MINUTES * MINUTE_MS),
    exp: epochSeconds(now + LIFETIME_MINUTES * MINUTE_MS),
  };
  const body = `${base64urlJson(JWT_HEADER)}.${base64urlJson(payload)}`;
  const signature = sign(SIGN_ALGORITHM, Buffer.from(body), privateKey);
  return `${body}.${signature.toString('base64url')}`;
}
