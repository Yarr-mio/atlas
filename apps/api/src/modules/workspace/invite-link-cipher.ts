import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';

const ALGORITHM = 'aes-256-gcm';
const IV_BYTES = 12;
const TAG_BYTES = 16;

/**
 * F05 `복사`용으로 초대 링크 토큰만 되돌릴 수 있게 암호화한다(이메일 초대는 해시만).
 * 결과는 base64url(iv | tag | 암호문). 팀 id를 AAD로 묶어 다른 팀 행으로 옮기면 풀리지 않는다.
 */
export function sealInviteToken(
  key: Buffer,
  token: string,
  workspaceId: string,
): string {
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv(ALGORITHM, key, iv);
  cipher.setAAD(Buffer.from(workspaceId));
  const body = Buffer.concat([cipher.update(token, 'utf8'), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), body]).toString('base64url');
}

/** 키가 바뀌었거나 값이 바뀌었으면 null(복사할 수 없는 링크로 본다) */
export function openInviteToken(
  key: Buffer,
  sealed: string,
  workspaceId: string,
): string | null {
  const raw = Buffer.from(sealed, 'base64url');
  if (raw.length <= IV_BYTES + TAG_BYTES) {
    return null;
  }
  try {
    const decipher = createDecipheriv(
      ALGORITHM,
      key,
      raw.subarray(0, IV_BYTES),
    );
    decipher.setAAD(Buffer.from(workspaceId));
    decipher.setAuthTag(raw.subarray(IV_BYTES, IV_BYTES + TAG_BYTES));
    return Buffer.concat([
      decipher.update(raw.subarray(IV_BYTES + TAG_BYTES)),
      decipher.final(),
    ]).toString('utf8');
  } catch {
    return null;
  }
}
