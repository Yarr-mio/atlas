import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import { type DeviceSession, ErrorCode } from '@polaris/schema';
import { AppError, notFoundError } from '@/common/errors/app-error.ts';
import { newRandomToken, sha256Hex } from '@/common/crypto/token.ts';
import { DAY_MS, MINUTE_MS } from '@/common/time/durations.ts';
import { Database } from '@/infra/prisma/index.ts';
import { RevocationBus, RevocationKind } from '@/infra/realtime/index.ts';

const SESSION_TTL_DAYS = 30;
const TOUCH_INTERVAL_MINUTES = 5;
/** 로그인 유지 기간 */
export const SESSION_TTL_MS = SESSION_TTL_DAYS * DAY_MS;
/** last_seen_at을 매 요청마다 쓰지 않도록 둔 간격 */
const TOUCH_INTERVAL_MS = TOUCH_INTERVAL_MINUTES * MINUTE_MS;
const USER_AGENT_MAX = 512;

export interface ActiveSession {
  sessionId: string;
  userId: string;
}

/** 서버 저장 세션 (S-1): 만들기 · 확인 · 목록 · 끊기 */
const LOGIN_REQUIRED_DETAIL = '로그인이 필요합니다.';

/** 로그인이 필요하다(401) */
export function unauthenticated(
  detail: string = LOGIN_REQUIRED_DETAIL,
): AppError {
  return new AppError(
    ErrorCode.AuthUnauthenticated,
    HttpStatus.UNAUTHORIZED,
    detail,
  );
}

@Injectable()
export class SessionService {
  private readonly db: Database;
  private readonly revocations: RevocationBus;

  constructor(
    @Inject(Database) db: Database,
    @Inject(RevocationBus) revocations: RevocationBus,
  ) {
    this.db = db;
    this.revocations = revocations;
  }

  async create(userId: string, userAgent: string | null): Promise<string> {
    const token = newRandomToken();
    await this.db.global.session.create({
      data: {
        userId,
        idHash: sha256Hex(token),
        expiresAt: new Date(Date.now() + SESSION_TTL_MS),
        userAgent: userAgent?.slice(0, USER_AGENT_MAX) ?? null,
      },
    });
    return token;
  }

  /** 쿠키 값으로 살아 있는 세션을 찾는다. 만료된 세션은 지운다 */
  async resolve(token: string): Promise<ActiveSession | null> {
    const session = await this.db.global.session.findUnique({
      where: { idHash: sha256Hex(token) },
    });
    if (!session) {
      return null;
    }
    const now = Date.now();
    if (session.expiresAt.getTime() <= now) {
      await this.db.global.session.deleteMany({ where: { id: session.id } });
      return null;
    }
    if (now - session.lastSeenAt.getTime() > TOUCH_INTERVAL_MS) {
      await this.db.global.session.update({
        where: { id: session.id },
        data: { lastSeenAt: new Date(now) },
      });
    }
    return { sessionId: session.id, userId: session.userId };
  }

  /** 살아 있는 세션. 토큰이 없거나 끝난 세션이면 401 */
  async require(
    token: string | null | undefined,
    detail: string = LOGIN_REQUIRED_DETAIL,
  ): Promise<ActiveSession> {
    const session = token ? await this.resolve(token) : null;
    if (!session) {
      throw unauthenticated(detail);
    }
    return session;
  }

  async list(current: ActiveSession): Promise<DeviceSession[]> {
    const sessions = await this.db.global.session.findMany({
      where: { userId: current.userId, expiresAt: { gt: new Date() } },
      orderBy: { lastSeenAt: 'desc' },
    });
    return sessions.map((s) => ({
      id: s.id,
      userAgent: s.userAgent,
      lastSeenAt: s.lastSeenAt.toISOString(),
      createdAt: s.createdAt.toISOString(),
      current: s.id === current.sessionId,
    }));
  }

  /** 내 세션 하나를 끊는다 (F03 기기별 로그아웃) */
  async revoke(userId: string, sessionId: string): Promise<void> {
    const { count } = await this.db.global.session.deleteMany({
      where: { id: sessionId, userId },
    });
    if (count === 0) {
      throw notFoundError('로그인 기기를 찾을 수 없습니다.');
    }
    this.revocations.revoke({ kind: RevocationKind.Session, sessionId });
  }

  /** 지금 기기만 남기고 끊는다 (F03 다른 모든 기기에서 로그아웃) */
  async revokeOthers(current: ActiveSession): Promise<void> {
    await this.db.global.session.deleteMany({
      where: { userId: current.userId, id: { not: current.sessionId } },
    });
    this.revocations.revoke({
      kind: RevocationKind.OtherSessions,
      userId: current.userId,
      keepSessionId: current.sessionId,
    });
  }

  async revokeToken(token: string): Promise<void> {
    const session = await this.db.global.session.findUnique({
      where: { idHash: sha256Hex(token) },
      select: { id: true },
    });
    if (!session) {
      return;
    }
    await this.db.global.session.deleteMany({ where: { id: session.id } });
    this.revocations.revoke({
      kind: RevocationKind.Session,
      sessionId: session.id,
    });
  }
}
