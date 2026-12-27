import { createHmac, timingSafeEqual } from 'node:crypto';

const ALGORITHM = 'sha256';
const PREFIX = `${ALGORITHM}=`;

/** `X-Hub-Signature-256` 값 */
export function signWebhook(secret: string, body: Uint8Array): string {
  return `${PREFIX}${createHmac(ALGORITHM, secret).update(body).digest('hex')}`;
}

/** 원문 바이트로 서명을 확인한다. 어디까지 맞았는지 응답 시간으로 드러나지 않게 비교한다 */
export function isSignedWebhook(
  secret: string,
  body: Uint8Array,
  signature: string | null,
): boolean {
  if (signature === null) {
    return false;
  }
  const expected = Buffer.from(signWebhook(secret, body));
  const actual = Buffer.from(signature);
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}
