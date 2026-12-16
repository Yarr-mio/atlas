import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import {
  ErrorCode,
  type Identity,
  LoginProvider,
  type Me,
  type UpdateMeInput,
} from '@polaris/schema';
import { AppError, notFoundError } from '@/common/errors/app-error.ts';
import {
  Database,
  lockUser,
  onUniqueViolation,
  type User,
} from '@/infra/prisma/index.ts';

function toMe(user: User): Me {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    avatarUrl: user.avatarUrl,
  };
}

function emailTaken(): AppError {
  return new AppError(
    ErrorCode.AuthEmailTaken,
    HttpStatus.CONFLICT,
    '다른 계정이 이미 이 이메일을 쓰고 있습니다.',
  );
}

/** 개인 설정: 프로필 · 계정 이메일 · 로그인 방법 (AC-3 · AC-4, K01) */
@Injectable()
export class AccountService {
  private readonly db: Database;

  constructor(@Inject(Database) db: Database) {
    this.db = db;
  }

  async me(userId: string): Promise<Me> {
    const user = await this.db.global.user.findUnique({
      where: { id: userId },
    });
    if (!user) {
      throw notFoundError('계정을 찾을 수 없습니다.');
    }
    return toMe(user);
  }

  async update(userId: string, input: UpdateMeInput): Promise<Me> {
    const { email } = input;
    if (email !== undefined) {
      await this.assertSelectableEmail(userId, email);
    }
    const user = await onUniqueViolation(
      () =>
        this.db.global.user.update({
          where: { id: userId },
          data: { name: input.name, email },
        }),
      emailTaken,
    );
    return toMe(user);
  }

  async identities(userId: string): Promise<Identity[]> {
    const rows = await this.db.global.authIdentity.findMany({
      where: { userId },
      orderBy: { createdAt: 'asc' },
    });
    return rows.flatMap((row) => {
      const provider = LoginProvider.safeParse(row.provider);
      return provider.success
        ? [
            {
              id: row.id,
              provider: provider.data,
              email: row.email,
              emailVerified: row.emailVerified,
            },
          ]
        : [];
    });
  }

  /** 해제는 최소 1개가 남을 때만 (AC-3). 계정 이메일을 주는 수단은 이메일을 먼저 바꾼다 */
  async unlink(userId: string, identityId: string): Promise<void> {
    await this.db.global.$transaction(async (tx) => {
      await lockUser(tx, userId);
      const user = await tx.user.findUniqueOrThrow({
        where: { id: userId },
        include: { identities: true },
      });
      const target = user.identities.find((i) => i.id === identityId);
      if (!target) {
        throw notFoundError('로그인 수단을 찾을 수 없습니다.');
      }
      const rest = user.identities.filter((i) => i.id !== identityId);
      if (rest.length === 0) {
        throw new AppError(
          ErrorCode.AuthLastIdentity,
          HttpStatus.CONFLICT,
          '마지막 남은 로그인 수단은 해제할 수 없습니다.',
        );
      }
      if (
        target.email === user.email &&
        !rest.some((i) => i.emailVerified && i.email === user.email)
      ) {
        throw new AppError(
          ErrorCode.AuthIdentityIsAccountEmail,
          HttpStatus.CONFLICT,
          '이 수단의 이메일이 계정 이메일입니다. 계정 이메일을 먼저 바꿔 주세요.',
        );
      }
      await tx.authIdentity.delete({ where: { id: identityId } });
    });
  }

  /** 계정 이메일은 연결된 수단의 인증된 이메일 중에서만 고른다 (AC-4) */
  private async assertSelectableEmail(
    userId: string,
    email: string,
  ): Promise<void> {
    const owned = await this.db.global.authIdentity.findFirst({
      where: { userId, email, emailVerified: true },
      select: { id: true },
    });
    if (!owned) {
      throw new AppError(
        ErrorCode.AuthEmailNotVerified,
        HttpStatus.UNPROCESSABLE_ENTITY,
        '연결된 로그인 수단의 인증된 이메일만 계정 이메일로 쓸 수 있습니다.',
      );
    }
    const taken = await this.db.global.user.findFirst({
      where: { email, id: { not: userId } },
      select: { id: true },
    });
    if (taken) {
      throw emailTaken();
    }
  }
}
