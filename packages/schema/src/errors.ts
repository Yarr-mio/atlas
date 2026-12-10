/** problem 응답의 `code` (`도메인.이유`, API 계약 R-2). 구현하며 추가한다 */
export const ErrorCode = {
  RequestInvalid: 'request.invalid',
  RequestNotFound: 'request.not_found',
  RequestFailed: 'request.failed',
  AuthUnauthenticated: 'auth.unauthenticated',
  AuthForbidden: 'auth.forbidden',
  AuthStateMismatch: 'auth.state_mismatch',
  AuthProviderUnavailable: 'auth.provider_unavailable',
  AuthProviderFailed: 'auth.provider_failed',
  AuthLastIdentity: 'auth.last_identity',
  AuthIdentityIsAccountEmail: 'auth.identity_is_account_email',
  AuthEmailNotVerified: 'auth.email_not_verified',
  AuthEmailTaken: 'auth.email_taken',
  AuthCodeInvalid: 'auth.code_invalid',
  AuthCodeExpired: 'auth.code_expired',
  AuthCodeRateLimited: 'auth.code_rate_limited',
  MailSendFailed: 'mail.send_failed',
  WorkspaceSlugTaken: 'workspace.slug_taken',
  MemberOwnerLocked: 'member.owner_locked',
  InviteInvalid: 'invite.invalid',
  InviteExpired: 'invite.expired',
  InviteEmailMismatch: 'invite.email_mismatch',
  ProjectKeyTaken: 'project.key_taken',
  TenantWorkspaceMismatch: 'tenant.workspace_mismatch',
  ServerInternal: 'server.internal',
} as const;

export type ErrorCode = (typeof ErrorCode)[keyof typeof ErrorCode];
