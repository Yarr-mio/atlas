import { LoginRejection } from '@polaris/schema';

/** 로그인 판정에 필요한 사실. DB · 세션 · 설정에서 모은다 */
export interface LoginFacts {
  /** 제공자가 확인해 준 이메일(소문자). 없으면 null */
  verifiedEmail: string | null;
  /** (provider, provider_user_id)가 이미 연결된 user */
  identityOwnerId: string | null;
  /** "수단 연결" 흐름 중이면 로그인한 user */
  linkingUserId: string | null;
  /** 인증된 이메일과 같은 user.email을 가진 user */
  emailOwnerId: string | null;
  /** 로그인 전에 연 초대가 세션에 있음 (W02-05에서 채운다) */
  hasInvite: boolean;
  /** SIGNUP_ALLOWLIST에 있음 (AC-8) */
  allowlisted: boolean;
}

export const DecisionKind = {
  Reject: 'reject',
  Login: 'login',
  Link: 'link',
  Signup: 'signup',
} as const;

export const SignupNext = {
  AcceptInvite: 'accept_invite',
  CreateTeam: 'create_team',
} as const;
export type SignupNext = (typeof SignupNext)[keyof typeof SignupNext];

export type LoginDecision =
  | { kind: typeof DecisionKind.Reject; reason: LoginRejection }
  | { kind: typeof DecisionKind.Login; userId: string }
  | {
      kind: typeof DecisionKind.Link;
      userId: string;
      email: string;
      alreadyLinked: boolean;
    }
  | { kind: typeof DecisionKind.Signup; email: string; next: SignupNext };

const reject = (reason: LoginRejection): LoginDecision => ({
  kind: DecisionKind.Reject,
  reason,
});

/** 수단 연결 (AC-3): 이미 다른 계정에 연결된 수단이면 거부 */
function decideLink(
  linkingUserId: string,
  email: string,
  facts: LoginFacts,
): LoginDecision {
  if (facts.identityOwnerId && facts.identityOwnerId !== linkingUserId) {
    return reject(LoginRejection.enum.identity_taken);
  }
  return {
    kind: DecisionKind.Link,
    userId: linkingUserId,
    email,
    alreadyLinked: facts.identityOwnerId === linkingUserId,
  };
}

/** 처음 보는 수단으로 가입 (AC-2 · AC-8) */
function decideSignup(email: string, facts: LoginFacts): LoginDecision {
  if (facts.emailOwnerId) {
    return reject(LoginRejection.enum.email_taken);
  }
  if (facts.hasInvite) {
    return { kind: DecisionKind.Signup, email, next: SignupNext.AcceptInvite };
  }
  if (facts.allowlisted) {
    return { kind: DecisionKind.Signup, email, next: SignupNext.CreateTeam };
  }
  return reject(LoginRejection.enum.invite_required);
}

/** 계정 노트 "로그인 판정 순서" (AC-1 · AC-2 · AC-3 · AC-4 · AC-8) */
export function decideLogin(facts: LoginFacts): LoginDecision {
  if (facts.verifiedEmail === null) {
    return reject(LoginRejection.enum.verified_email_required);
  }
  if (facts.linkingUserId) {
    return decideLink(facts.linkingUserId, facts.verifiedEmail, facts);
  }
  if (facts.identityOwnerId) {
    return { kind: DecisionKind.Login, userId: facts.identityOwnerId };
  }
  return decideSignup(facts.verifiedEmail, facts);
}
