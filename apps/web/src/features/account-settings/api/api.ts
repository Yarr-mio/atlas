import {
  DeviceSessionList,
  IdentityList,
  Me,
  type UpdateMeInput,
} from '@polaris/schema';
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
