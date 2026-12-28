import { isLoopbackHost, type OAuthConsentContext } from '@polaris/schema';

/**
 * 확인되지 않은 앱이 권한을 사용자 컴퓨터 밖의 서버로 가져가는 요청인지.
 * 앱 이름은 누구나 지어낼 수 있으므로, 이때는 주소를 보고 사람이 직접 고르게 한다
 */
export function sendsAccessOutside({
  client,
  redirectUri,
}: Pick<OAuthConsentContext, 'client' | 'redirectUri'>): boolean {
  if (client.verified) {
    return false;
  }
  try {
    return !isLoopbackHost(new URL(redirectUri).hostname);
  } catch {
    return true;
  }
}
