import type { OAuthProvider } from '@polaris/schema';
import { randomUUID } from 'node:crypto';
import { expect } from 'vitest';
import type { ProviderProfile } from '@/modules/auth/oauth/oauth-client.ts';
import { newRandomToken, sha256Hex } from '@/common/crypto/token.ts';
import {
  ALLOWED_EMAIL,
  APP_ORIGIN,
  type AuthApp,
  cookieHeader,
  cookiesOf,
} from './auth-app.ts';
import type { TestDatabase } from './test-database.ts';
// 리뷰(2026-12-17): 쿠키 이름을 글자로 다시 두지 않고 AuthCookie를 쓴다(테스트 10곳 공통)
import { AuthCookie } from '@/modules/auth/auth-cookies.ts';

export const SESSION = AuthCookie.Session;
export const INVITE = AuthCookie.Invite;
const DAY_MS = 86_400_000;
const INVITE_PREFIX = `${APP_ORIGIN}/invite/`;

export interface Cookies {
  session?: string;
  invite?: string;
}

export function profile(email: string): ProviderProfile {
  return {
    providerUserId: randomUUID(),
    verifiedEmail: email,
    name: email.split('@')[0] ?? email,
    avatarUrl: null,
  };
}

export function tokenOf(url: string): string {
  expect(url.startsWith(INVITE_PREFIX)).toBe(true);
  return url.slice(INVITE_PREFIX.length);
}

/** 팀 · 초대 통합 테스트의 요청 · 데이터 준비 */
export class WorkspaceFixture {
  readonly ws: string;
  owner = '';
  private readonly db: TestDatabase;
  private readonly auth: AuthApp;

  constructor(db: TestDatabase, auth: AuthApp, ws: string) {
    this.db = db;
    this.auth = auth;
    this.ws = ws;
  }

  api(path: string, cookies: Cookies, init: RequestInit = {}) {
    return fetch(`${this.auth.baseUrl}${path}`, {
      ...init,
      headers: {
        'content-type': 'application/json',
        cookie: cookieHeader({
          [SESSION]: cookies.session,
          [INVITE]: cookies.invite,
        }),
      },
    });
  }

  post(path: string, cookies: Cookies, body?: unknown) {
    return this.api(path, cookies, {
      method: 'POST',
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  }

  /** 시작 → 가짜 제공자 → 콜백. 초대 쿠키를 실어 보낸다 */
  async signInWith(
    provider: OAuthProvider,
    who: ProviderProfile,
    invite?: string,
  ): Promise<Response> {
    const start = await fetch(`${this.auth.baseUrl}/auth/${provider}/login`, {
      redirect: 'manual',
    });
    const state = new URL(start.headers.get('location') ?? '').searchParams.get(
      'state',
    );
    const code = randomUUID();
    this.auth.fakes[provider].profiles.set(code, who);
    return fetch(
      `${this.auth.baseUrl}/auth/${provider}/callback?code=${code}&state=${state}`,
      {
        redirect: 'manual',
        headers: {
          cookie: cookieHeader({
            [AuthCookie.OAuthFlow]: cookiesOf(start).get(AuthCookie.OAuthFlow),
            [INVITE]: invite,
          }),
        },
      },
    );
  }

  /** 허용 목록 계정으로 가입하고 팀을 만든다 */
  async createOwnerTeam(): Promise<Response> {
    const res = await this.signInWith('google', profile(ALLOWED_EMAIL));
    this.owner = cookiesOf(res).get(SESSION) ?? '';
    const created = await this.post(
      '/workspaces',
      { session: this.owner },
      { name: 'Acme 팀', slug: this.ws },
    );
    expect(created.status).toBe(201);
    return res;
  }

  /** 가입 절차 없이 인증된 Google 수단 하나를 가진 사용자와 세션을 만든다 */
  async createUser(email: string): Promise<string> {
    const token = newRandomToken();
    await this.db.prisma.user.create({
      data: {
        email,
        name: email.split('@')[0] ?? email,
        identities: {
          create: {
            provider: 'google',
            providerUserId: randomUUID(),
            email,
            emailVerified: true,
          },
        },
        sessions: {
          create: {
            idHash: sha256Hex(token),
            expiresAt: new Date(Date.now() + DAY_MS),
          },
        },
      },
    });
    return token;
  }

  /** owner가 초대 메일을 보내고 그 메일의 토큰을 돌려준다 */
  async inviteEmail(email: string): Promise<string> {
    const res = await this.post(
      `/workspaces/${this.ws}/invites`,
      { session: this.owner },
      { emails: [email], role: 'member' },
    );
    expect(res.status).toBe(204);
    return this.lastMailToken();
  }

  /** 팀 설정 초대 목록(F05)에서 그 주소의 대기 중 초대 id */
  async pendingInviteId(email: string): Promise<string> {
    const overview = await this.api(`/workspaces/${this.ws}/invites`, {
      session: this.owner,
    });
    const { emails } = (await overview.json()) as {
      emails: { id: string; email: string }[];
    };
    return emails.find((item) => item.email === email)?.id ?? '';
  }

  lastMailToken(): string {
    return tokenOf(this.auth.mailer.lastInviteUrl());
  }

  async memberRole(email: string): Promise<string | undefined> {
    const member = await this.db.prisma.workspaceMember.findFirst({
      where: { user: { email }, workspace: { slug: this.ws } },
    });
    return member?.role;
  }

  async auditActions(): Promise<string[]> {
    const rows = await this.db.prisma.auditLog.findMany({
      where: { workspace: { slug: this.ws } },
      orderBy: { createdAt: 'asc' },
    });
    return rows.map((row) => row.action);
  }

  userCount(email: string): Promise<number> {
    return this.db.prisma.user.count({ where: { email } });
  }

  /** 막힌 로그인 응답이 남긴 안내(GET /auth/notice) */
  async notice(rejected: Response): Promise<unknown> {
    const res = await fetch(`${this.auth.baseUrl}/auth/notice`, {
      headers: {
        cookie: cookieHeader({
          [AuthCookie.LoginNotice]: cookiesOf(rejected).get(
            AuthCookie.LoginNotice,
          ),
        }),
      },
    });
    return res.json();
  }

  async userId(email: string): Promise<string> {
    const user = await this.db.prisma.user.findUniqueOrThrow({
      where: { email },
    });
    return user.id;
  }

  /** owner가 초대 링크(K04)를 만든다 */
  async createLink(maxUses: number | null = null): Promise<{
    url: string;
    link: { id: string; url: string | null };
  }> {
    const res = await this.post(
      `/workspaces/${this.ws}/invite-links`,
      { session: this.owner },
      { role: 'member', expiresInDays: 7, maxUses },
    );
    expect(res.status).toBe(201);
    return (await res.json()) as {
      url: string;
      link: { id: string; url: string | null };
    };
  }

  /** 팀 설정 초대 목록(F05)의 그 링크 */
  async listedLink(
    id: string,
  ): Promise<{ id: string; url: string | null } | undefined> {
    const overview = await this.api(`/workspaces/${this.ws}/invites`, {
      session: this.owner,
    });
    const { links } = (await overview.json()) as {
      links: { id: string; url: string | null }[];
    };
    return links.find((link) => link.id === id);
  }

  /** DB에 저장된 초대 행의 모든 칸을 글자로(평문 토큰 검사용) */
  async rawInviteRows(): Promise<string> {
    return JSON.stringify(await this.db.prisma.workspaceInvite.findMany());
  }

  inviteRow(id: string) {
    return this.db.prisma.workspaceInvite.findUniqueOrThrow({ where: { id } });
  }

  /** 암호문 칸이 생기기 전에 만든 링크(해시만 있음)처럼 만든다 */
  dropLinkCiphertext(id: string) {
    return this.db.prisma.workspaceInvite.update({
      where: { id },
      data: { tokenCiphertext: null },
    });
  }

  expireInvites(email: string) {
    return this.db.prisma.workspaceInvite.updateMany({
      where: { email },
      data: { expiresAt: new Date(Date.now() - DAY_MS) },
    });
  }
}
