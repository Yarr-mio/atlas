import { z } from 'zod';

/** 로그인 수단 (AC-1 · AC-9). chatgpt는 에이전트 연결용이라 로그인 수단이 아니다 */
export const LoginProvider = z.enum(['google', 'github', 'email']);
export type LoginProvider = z.infer<typeof LoginProvider>;

/** 제공자 로그인(OAuth)을 거치는 수단 */
export const OAuthProvider = z.enum(['google', 'github']);
export type OAuthProvider = z.infer<typeof OAuthProvider>;

export const OAuthProviderParam = z.object({ provider: OAuthProvider });
export type OAuthProviderParam = z.infer<typeof OAuthProviderParam>;

export const OAuthCallbackQuery = z.object({
  code: z.string().min(1),
  state: z.string().min(1),
});
export type OAuthCallbackQuery = z.infer<typeof OAuthCallbackQuery>;

export const IdParam = z.object({ id: z.uuid() });
export type IdParam = z.infer<typeof IdParam>;

/** 로그인 판정에서 막힌 이유 (계정 노트 "로그인 판정 순서") */
export const LoginRejection = z.enum([
  'verified_email_required',
  'email_taken',
  'invite_required',
  'identity_taken',
  'invite_email_mismatch',
]);
export type LoginRejection = z.infer<typeof LoginRejection>;

/** 막힌 로그인을 로그인 화면에 알리는 내용 (K02 · K03 · K05 · 초대 필요) */
export const LoginNotice = z.object({
  reason: LoginRejection,
  provider: LoginProvider,
  email: z.string().nullable(),
  existingProviders: z.array(LoginProvider),
  /** 초대 이메일 불일치(K03)일 때만: 보관한 이메일 초대의 주소 */
  invitedEmail: z.string().optional(),
});
export type LoginNotice = z.infer<typeof LoginNotice>;

export const LoginNoticeResponse = z.object({
  notice: LoginNotice.nullable(),
});
export type LoginNoticeResponse = z.infer<typeof LoginNoticeResponse>;

export const Me = z.object({
  id: z.uuid(),
  name: z.string(),
  email: z.string(),
  avatarUrl: z.string().nullable(),
});
export type Me = z.infer<typeof Me>;

const NAME_MAX = 80;

/** 앞뒤 공백을 빼고 소문자로 맞춘 이메일 (AC-9 provider_user_id) */
export const NormalizedEmail = z.string().trim().toLowerCase().pipe(z.email());

export const UpdateMeInput = z
  .object({
    name: z.string().trim().min(1).max(NAME_MAX).optional(),
    email: NormalizedEmail.optional(),
  })
  .refine((v) => v.name !== undefined || v.email !== undefined, {
    message: 'name · email 중 하나는 있어야 한다',
  });
export type UpdateMeInput = z.infer<typeof UpdateMeInput>;

export const Identity = z.object({
  id: z.uuid(),
  provider: LoginProvider,
  email: z.string(),
  emailVerified: z.boolean(),
});
export type Identity = z.infer<typeof Identity>;

export const IdentityList = z.object({ items: z.array(Identity) });
export type IdentityList = z.infer<typeof IdentityList>;

export const DeviceSession = z.object({
  id: z.uuid(),
  userAgent: z.string().nullable(),
  lastSeenAt: z.iso.datetime(),
  createdAt: z.iso.datetime(),
  current: z.boolean(),
});
export type DeviceSession = z.infer<typeof DeviceSession>;

export const DeviceSessionList = z.object({ items: z.array(DeviceSession) });
export type DeviceSessionList = z.infer<typeof DeviceSessionList>;

/** 이메일 인증번호 규칙 (AC-9 세부) */
export const EmailCodePolicy = {
  length: 6,
  ttlMinutes: 10,
  maxAttempts: 5,
  resendSeconds: 60,
  perEmailPerHour: 5,
  perIpPerHour: 20,
} as const;

const EMAIL_CODE_PATTERN = new RegExp(`^\\d{${EmailCodePolicy.length}}$`);

export const SendEmailCodeInput = z.object({ email: NormalizedEmail });
export type SendEmailCodeInput = z.infer<typeof SendEmailCodeInput>;

export const VerifyEmailCodeInput = z.object({
  email: NormalizedEmail,
  code: z.string().regex(EMAIL_CODE_PATTERN),
});
export type VerifyEmailCodeInput = z.infer<typeof VerifyEmailCodeInput>;

/** 인증번호 확인 뒤 웹이 이동할 경로 (로그인됨 · 막힌 로그인 안내) */
export const EmailLoginResult = z.object({ redirectTo: z.string() });
export type EmailLoginResult = z.infer<typeof EmailLoginResult>;
