import { apiRequest, NoContent } from '@/shared/api-client';

/** 서버 세션을 끊는다 (W02-02 POST /auth/logout) */
export function logout(): Promise<void> {
  return apiRequest('/auth/logout', NoContent, { method: 'POST' });
}
