import { type KeyObject, verify } from 'node:crypto';

/** 이 App의 키로 서명한 JWT인지 */
export function isSignedBy(
  publicKey: KeyObject,
  appId: string,
  token: string | undefined,
): boolean {
  const [header = '', payload = '', signature = ''] = (token ?? '').split('.');
  if (signature === '') {
    return false;
  }
  const claims = JSON.parse(
    Buffer.from(payload, 'base64url').toString(),
  ) as Record<string, unknown>;
  return (
    claims['iss'] === appId &&
    verify(
      'RSA-SHA256',
      Buffer.from(`${header}.${payload}`),
      publicKey,
      Buffer.from(signature, 'base64url'),
    )
  );
}
