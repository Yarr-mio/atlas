import {
  DeviceSessionList,
  IdentityList,
  Me,
  type UpdateMeInput,
} from '@polaris/schema';
// 리뷰(2026-12-17): features/auth가 다시 내보내던 api-client를 지우고 다른 기능처럼 shared에서 바로 가져온다
import { apiRequest, NoContent } from '@/shared/api-client';

export const accountApi = {
  me: () => apiRequest('/me', Me),
  updateMe: (input: UpdateMeInput) =>
    apiRequest('/me', Me, { method: 'PATCH', body: JSON.stringify(input) }),
  identities: () => apiRequest('/me/identities', IdentityList),
  unlink: (id: string) =>
    apiRequest(`/me/identities/${id}`, NoContent, { method: 'DELETE' }),
  sessions: () => apiRequest('/me/sessions', DeviceSessionList),
  revokeSession: (id: string) =>
    apiRequest(`/me/sessions/${id}`, NoContent, { method: 'DELETE' }),
  revokeOtherSessions: () =>
    apiRequest('/me/sessions', NoContent, { method: 'DELETE' }),
};
