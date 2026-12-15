import { AcceptedInvite, InvitePreview, Me } from '@polaris/schema';
import { apiRequest, NoContent, nullIfUnauthorized } from '@/shared/api-client';

export const inviteApi = {
  hold: (token: string) =>
    apiRequest('/invites/hold', InvitePreview, {
      method: 'POST',
      body: JSON.stringify({ token }),
    }),
  current: () => apiRequest('/invites/current', InvitePreview),
  accept: () =>
    apiRequest('/invites/current/accept', AcceptedInvite, { method: 'POST' }),
  decline: () =>
    apiRequest('/invites/current', NoContent, { method: 'DELETE' }),
  /** 로그인 안 했으면 null */
  // 리뷰(2026-12-17): 401 → null 처리를 shared/api-client의 nullIfUnauthorized로 바꿨다(앱 틀과 같은 본문)
  me: (): Promise<Me | null> => nullIfUnauthorized(apiRequest('/me', Me)),
};
