/** problem 응답의 `code` (`도메인.이유`, API 계약 R-2). 구현하며 추가한다 */
export const ErrorCode = {
  RequestInvalid: 'request.invalid',
  RequestNotFound: 'request.not_found',
  RequestFailed: 'request.failed',
  AuthUnauthenticated: 'auth.unauthenticated',
  AuthForbidden: 'auth.forbidden',
  TenantWorkspaceMismatch: 'tenant.workspace_mismatch',
  ServerInternal: 'server.internal',
} as const;

export type ErrorCode = (typeof ErrorCode)[keyof typeof ErrorCode];
