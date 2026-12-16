import { HttpStatus, Inject, Injectable, Logger } from '@nestjs/common';
import { EmailCodePolicy, ErrorCode, LoginProvider } from '@polaris/schema';
import { HOUR_MS } from '@/common/time/durations.ts';
import { AppError } from '@/common/errors/app-error.ts';
import { MAILER, type Mailer } from '@/infra/mail/index.ts';
import { Database } from '@/infra/prisma/index.ts';
import {
  emailCodeMatches,
  hashEmailCode,
  newEmailCode,
} from '@/modules/auth/email-code.ts';
import { emailCodeMail } from '@/modules/auth/email-code-mail.ts';
import {
  codeExpiresAt,
  isCodeUsable,
  sendRetryAfterSeconds,
} from '@/modules/auth/email-code-policy.ts';
import {
  LoginService,
  type LoginResult,
} from '@/modules/auth/login.service.ts';

const SECONDS_PER_MINUTE = 60;
const EXPIRED_DETAIL = '인증번호가 만료됐습니다. 다시 보내 주세요.';

export interface VerifyInput {
  email: string;
  code: string;
  /** 로그인 전에 연 초대 토큰 (AC-7) */
  inviteToken: string | null;
  userAgent: string | null;
}

const codeExpired = (detail: string) =>
  new AppError(ErrorCode.AuthCodeExpired, HttpStatus.BAD_REQUEST, detail);

function waitText(seconds: number): string {
  return seconds < SECONDS_PER_MINUTE
    ? `${seconds}초`
    : `${Math.ceil(seconds / SECONDS_PER_MINUTE)}분`;
}

/** 이메일 인증번호 로그인 (AC-9): 번호를 보내고, 맞으면 로그인 판정으로 넘긴다 */
@Injectable()
export class EmailLoginService {
  private readonly logger = new Logger(EmailLoginService.name);
  private readonly db: Database;
  private readonly mailer: Mailer;
  private readonly login: LoginService;

  constructor(
    @Inject(Database) db: Database,
    @Inject(MAILER) mailer: Mailer,
    @Inject(LoginService) login: LoginService,
  ) {
    this.db = db;
    this.mailer = mailer;
    this.login = login;
  }

  /** 새 번호를 보낸다. 이전 번호는 가장 최근 번호만 확인하므로 자연히 무효가 된다 */
  async sendCode(email: string, ipAddress: string | null): Promise<void> {
    const now = new Date();
    await this.ensureCanSend(email, ipAddress, now);
    const code = newEmailCode();
    const row = await this.db.global.emailLoginCode.create({
      data: {
        email,
        codeHash: hashEmailCode(email, code),
        ipAddress,
        expiresAt: codeExpiresAt(now),
        createdAt: now,
      },
      select: { id: true },
    });
    try {
      await this.mailer.send(emailCodeMail(email, code));
    } catch (error) {
      await this.db.global.emailLoginCode.delete({ where: { id: row.id } });
      this.logger.error({ err: error }, '인증번호 메일 발송 실패');
      throw new AppError(
        ErrorCode.MailSendFailed,
        HttpStatus.BAD_GATEWAY,
        '인증번호 메일을 보내지 못했습니다.',
      );
    }
  }

  async verify(input: VerifyInput): Promise<LoginResult> {
    const now = new Date();
    const latest = await this.db.global.emailLoginCode.findFirst({
      where: { email: input.email },
      orderBy: { createdAt: 'desc' },
    });
    if (!latest || !isCodeUsable(latest, now)) {
      throw codeExpired(EXPIRED_DETAIL);
    }
    const [counted] = await this.db.global.emailLoginCode.updateManyAndReturn({
      where: {
        id: latest.id,
        consumedAt: null,
        expiresAt: { gt: now },
        attempts: { lt: EmailCodePolicy.maxAttempts },
      },
      data: { attempts: { increment: 1 } },
      select: { attempts: true },
    });
    if (!counted) {
      throw codeExpired(EXPIRED_DETAIL);
    }
    if (!emailCodeMatches(input.email, input.code, latest.codeHash)) {
      throw this.wrongCode(counted.attempts);
    }
    await this.consume(latest.id);
    return this.login.complete(
      LoginProvider.enum.email,
      {
        providerUserId: input.email,
        verifiedEmail: input.email,
        name: null,
        avatarUrl: null,
      },
      {
        linkingUserId: null,
        inviteToken: input.inviteToken,
        userAgent: input.userAgent,
      },
    );
  }

  private async ensureCanSend(
    email: string,
    ipAddress: string | null,
    now: Date,
  ): Promise<void> {
    const since = new Date(now.getTime() - HOUR_MS);
    const [byEmail, byIp] = await Promise.all([
      this.db.global.emailLoginCode.findMany({
        where: { email, createdAt: { gt: since } },
        select: { createdAt: true },
      }),
      ipAddress
        ? this.db.global.emailLoginCode.findMany({
            where: { ipAddress, createdAt: { gt: since } },
            select: { createdAt: true },
          })
        : [],
    ]);
    const retryAfter = sendRetryAfterSeconds(
      {
        byEmail: byEmail.map((r) => r.createdAt),
        byIp: byIp.map((r) => r.createdAt),
      },
      now,
    );
    if (retryAfter !== null) {
      throw new AppError(
        ErrorCode.AuthCodeRateLimited,
        HttpStatus.TOO_MANY_REQUESTS,
        `${waitText(retryAfter)} 뒤에 다시 보낼 수 있습니다.`,
        { retryAfter },
      );
    }
  }

  private wrongCode(attempts: number): AppError {
    const remaining = EmailCodePolicy.maxAttempts - attempts;
    if (remaining <= 0) {
      return codeExpired(
        `${EmailCodePolicy.maxAttempts}번 틀려 이 인증번호는 쓸 수 없습니다. 다시 보내 주세요.`,
      );
    }
    return new AppError(
      ErrorCode.AuthCodeInvalid,
      HttpStatus.BAD_REQUEST,
      `인증번호가 맞지 않습니다. ${remaining}번 더 입력할 수 있습니다.`,
    );
  }

  /** 쓴 번호는 만료 (AC-9) */
  private async consume(id: string): Promise<void> {
    const { count } = await this.db.global.emailLoginCode.updateMany({
      where: { id, consumedAt: null },
      data: { consumedAt: new Date() },
    });
    if (count === 0) {
      throw codeExpired('이미 사용한 인증번호입니다. 다시 보내 주세요.');
    }
  }
}
