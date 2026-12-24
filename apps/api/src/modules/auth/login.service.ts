import { Inject, Injectable } from '@nestjs/common';
import {
  LoginProvider,
  LoginRejection,
  type LoginNotice,
} from '@polaris/schema';
import { ENV } from '@/common/env/env.module.ts';
import type { Env } from '@/common/env/env.ts';
import { Database, isUniqueViolation } from '@/infra/prisma/index.ts';
import {
  DecisionKind,
  decideLogin,
  type HeldInvite,
  type LoginDecision,
  type LoginFacts,
  SignupNext,
} from '@/modules/auth/login-decision.ts';
import type { ProviderProfile } from '@/modules/auth/oauth/oauth-client.ts';
import { SessionService } from '@/modules/auth/session.service.ts';
import { findInviteByToken } from '@/modules/workspace/invite-lookup.ts';
import {
  InviteState,
  inviteStateOf,
} from '@/modules/workspace/invite-state.ts';

export interface LoginContext {
  linkingUserId: string | null;
  /** 로그인 전에 연 초대 토큰 (AC-7) */
  inviteToken: string | null;
  userAgent: string | null;
}

export const LoginResultKind = {
  Rejected: 'rejected',
  SignedIn: 'signed_in',
  Linked: 'linked',
} as const;

export type LoginResult =
  | { kind: typeof LoginResultKind.Rejected; notice: LoginNotice }
  | {
      kind: typeof LoginResultKind.SignedIn;
      sessionToken: string;
      next: SignupNext | null;
    }
  | { kind: typeof LoginResultKind.Linked };

interface Attempt {
  provider: LoginProvider;
  profile: ProviderProfile;
  email: string | null;
}

const EMAIL_LOCAL_SEPARATOR = '@';

/** 제공자 콜백 · 이메일 인증번호 확인 뒤 로그인 판정을 내리고 그대로 반영한다 (계정 노트 "로그인 판정 순서") */
@Injectable()
export class LoginService {
  private readonly db: Database;
  private readonly sessions: SessionService;
  private readonly allowlist: ReadonlySet<string>;
  private readonly publicSignup: boolean;

  constructor(
    @Inject(Database) db: Database,
    @Inject(SessionService) sessions: SessionService,
    @Inject(ENV) env: Pick<Env, 'SIGNUP_ALLOWLIST' | 'PUBLIC_SIGNUP'>,
  ) {
    this.db = db;
    this.sessions = sessions;
    this.allowlist = new Set(env.SIGNUP_ALLOWLIST);
    this.publicSignup = env.PUBLIC_SIGNUP;
  }

  /** 가입 · 연결이 동시 요청과 경합해 유일 제약을 어기면 한 번 다시 판정해 먼저 검사할 때와 같은 결과를 낸다 */
  async complete(
    provider: LoginProvider,
    profile: ProviderProfile,
    context: LoginContext,
  ): Promise<LoginResult> {
    const attempt: Attempt = {
      provider,
      profile,
      email: profile.verifiedEmail?.toLowerCase() ?? null,
    };
    try {
      return await this.decideAndApply(attempt, context);
    } catch (error) {
      if (!isUniqueViolation(error)) {
        throw error;
      }
      return this.decideAndApply(attempt, context);
    }
  }

  private async decideAndApply(
    attempt: Attempt,
    context: LoginContext,
  ): Promise<LoginResult> {
    const facts = await this.gatherFacts(attempt, context);
    return this.apply(decideLogin(facts), attempt, context, facts.invite);
  }

  private async gatherFacts(
    attempt: Attempt,
    context: LoginContext,
  ): Promise<LoginFacts> {
    const identity = await this.db.global.authIdentity.findUnique({
      where: {
        provider_providerUserId: {
          provider: attempt.provider,
          providerUserId: attempt.profile.providerUserId,
        },
      },
      select: { userId: true },
    });
    const emailOwner = attempt.email
      ? await this.db.global.user.findUnique({
          where: { email: attempt.email },
          select: { id: true },
        })
      : null;
    return {
      verifiedEmail: attempt.email,
      identityOwnerId: identity?.userId ?? null,
      linkingUserId: context.linkingUserId,
      emailOwnerId: emailOwner?.id ?? null,
      invite: await this.heldInvite(context.inviteToken),
      allowlisted: attempt.email !== null && this.allowlist.has(attempt.email),
      publicSignup: this.publicSignup,
    };
  }

  /** 판정의 "세션에 초대 토큰 있음": 보관한 토큰이 지금도 쓸 수 있는 초대여야 한다 */
  private async heldInvite(token: string | null): Promise<HeldInvite | null> {
    const found = token ? await findInviteByToken(this.db, token) : null;
    if (
      found === null ||
      inviteStateOf(found.invite, new Date()) !== InviteState.Open
    ) {
      return null;
    }
    return { email: found.invite.email };
  }

  private async apply(
    decision: LoginDecision,
    attempt: Attempt,
    context: LoginContext,
    invite: HeldInvite | null,
  ): Promise<LoginResult> {
    switch (decision.kind) {
      case DecisionKind.Reject:
        return this.reject(decision.reason, attempt, invite);
      case DecisionKind.Login:
        await this.refreshIdentity(attempt);
        return this.signIn(
          decision.userId,
          context,
          invite ? SignupNext.AcceptInvite : null,
        );
      case DecisionKind.Link:
        await this.link(decision, attempt);
        return { kind: LoginResultKind.Linked };
      case DecisionKind.Signup:
        return this.signIn(
          await this.signUp(decision.email, attempt),
          context,
          decision.next,
        );
    }
  }

  private async reject(
    reason: LoginRejection,
    attempt: Attempt,
    invite: HeldInvite | null,
  ): Promise<LoginResult> {
    const existingProviders =
      reason === LoginRejection.enum.email_taken && attempt.email
        ? await this.providersOf(attempt.email)
        : [];
    const invitedEmail =
      reason === LoginRejection.enum.invite_email_mismatch
        ? invite?.email
        : null;
    return {
      kind: LoginResultKind.Rejected,
      notice: {
        reason,
        provider: attempt.provider,
        email: attempt.email,
        existingProviders,
        ...(invitedEmail ? { invitedEmail } : {}),
      },
    };
  }

  private async providersOf(email: string): Promise<LoginProvider[]> {
    const identities = await this.db.global.authIdentity.findMany({
      where: { user: { email } },
      select: { provider: true },
      orderBy: { createdAt: 'asc' },
    });
    return identities.flatMap(({ provider }) =>
      isLoginProvider(provider) ? [provider] : [],
    );
  }

  private async signIn(
    userId: string,
    context: LoginContext,
    next: SignupNext | null,
  ): Promise<LoginResult> {
    const sessionToken = await this.sessions.create(userId, context.userAgent);
    return { kind: LoginResultKind.SignedIn, sessionToken, next };
  }

  /** AC-1: 로그인할 때마다 그 수단의 이메일 · 인증 여부를 갱신한다 */
  private async refreshIdentity(attempt: Attempt): Promise<void> {
    await this.db.global.authIdentity.update({
      where: {
        provider_providerUserId: {
          provider: attempt.provider,
          providerUserId: attempt.profile.providerUserId,
        },
      },
      data: {
        ...(attempt.email ? { email: attempt.email } : {}),
        emailVerified: true,
        lastLoginAt: new Date(),
      },
    });
  }

  private async link(
    decision: Extract<LoginDecision, { kind: typeof DecisionKind.Link }>,
    attempt: Attempt,
  ): Promise<void> {
    if (decision.alreadyLinked) {
      await this.refreshIdentity(attempt);
      return;
    }
    await this.db.global.authIdentity.create({
      data: {
        userId: decision.userId,
        ...identityData(attempt, decision.email),
      },
    });
  }

  private async signUp(email: string, attempt: Attempt): Promise<string> {
    const user = await this.db.global.user.create({
      data: {
        email,
        name:
          attempt.profile.name ??
          email.split(EMAIL_LOCAL_SEPARATOR)[0] ??
          email,
        avatarUrl: attempt.profile.avatarUrl,
        identities: { create: identityData(attempt, email) },
      },
      select: { id: true },
    });
    return user.id;
  }
}

function identityData(attempt: Attempt, email: string) {
  return {
    provider: attempt.provider,
    providerUserId: attempt.profile.providerUserId,
    email,
    emailVerified: true,
    lastLoginAt: new Date(),
  };
}

function isLoginProvider(provider: string): provider is LoginProvider {
  return LoginProvider.safeParse(provider).success;
}
