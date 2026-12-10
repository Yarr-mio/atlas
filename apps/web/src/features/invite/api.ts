import { AcceptedInvite, InvitePreview, Me } from '@polaris/schema';
import { ApiError, apiRequest, NoContent } from '@/shared/api-client';

const UNAUTHORIZED = 401;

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
  me: async (): Promise<Me | null> => {
    try {
      return await apiRequest('/me', Me);
    } catch (cause) {
      if (cause instanceof ApiError && cause.status === UNAUTHORIZED) {
        return null;
      }
      throw cause;
    }
  },
};
