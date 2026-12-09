import { LoginNotice } from '@polaris/schema';

/** 막힌 로그인 안내를 쿠키에 싣는다. 이메일을 URL에 남기지 않기 위해서다 */
export function encodeNotice(notice: LoginNotice): string {
  return Buffer.from(JSON.stringify(notice)).toString('base64url');
}

export function decodeNotice(raw: string | null): LoginNotice | null {
  if (raw === null) {
    return null;
  }
  try {
    const parsed = LoginNotice.safeParse(
      JSON.parse(Buffer.from(raw, 'base64url').toString('utf8')),
    );
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}
