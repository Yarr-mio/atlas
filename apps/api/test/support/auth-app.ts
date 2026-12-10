import 'reflect-metadata';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { OAuthProvider } from '@polaris/schema';
import { vi } from 'vitest';
import { AppModule } from '@/app.module.ts';
import { MAILER, type Mailer, type MailMessage } from '@/infra/mail/index.ts';
import {
  OAUTH_CLIENTS,
  type OAuthClient,
  type OAuthClients,
  type ProviderProfile,
} from '@/modules/auth/oauth/oauth-client.ts';
import {
  INVITE_MAILER,
  type InviteMail,
  type InviteMailer,
} from '@/modules/workspace/invite-mailer.ts';

export const APP_ORIGIN = 'http://app.test';
export const ALLOWED_EMAIL = 'owner@example.com';

/** code → 프로필을 미리 등록해 두는 가짜 제공자 */
class FakeOAuthClient implements OAuthClient {
  readonly profiles = new Map<string, ProviderProfile>();

  authorizationUrl(state: string): string {
    return `https://provider.test/authorize?state=${state}`;
  }

  exchange(code: string): Promise<ProviderProfile> {
    const profile = this.profiles.get(code);
    if (!profile) {
      return Promise.reject(new Error(`unknown code ${code}`));
    }
    return Promise.resolve(profile);
  }
}

/** 보낸 메일을 쌓아 두는 가짜 발송. failNext면 한 번 실패한다 */
export class FakeMailer implements Mailer {
  readonly sent: MailMessage[] = [];
  failNext = false;

  send(message: MailMessage): Promise<void> {
    if (this.failNext) {
      this.failNext = false;
      return Promise.reject(new Error('발송 실패'));
    }
    this.sent.push(message);
    return Promise.resolve();
  }

  /** 그 주소로 마지막에 보낸 인증번호 */
  lastCodeTo(email: string): string {
    const message = this.sent.findLast((m) => m.to === email);
    const code = /인증번호: (\d{6})/.exec(message?.text ?? '')?.[1];
    if (!code) {
      throw new Error(`${email}로 보낸 인증번호 없음`);
    }
    return code;
  }
}

/** 보낸 초대 메일을 모아 두는 가짜 발송 */
class FakeInviteMailer implements InviteMailer {
  readonly sent: InviteMail[] = [];

  sendInvite(mail: InviteMail): Promise<void> {
    this.sent.push(mail);
    return Promise.resolve();
  }
}

export interface AuthApp {
  app: INestApplication;
  baseUrl: string;
  fakes: Record<OAuthProvider, FakeOAuthClient>;
  mailer: FakeMailer;
  mails: InviteMail[];
}

export interface AuthAppOptions {
  /** 가짜 대신 설정(MAIL_TRANSPORT)대로 실제 발송한다 */
  realMailer?: boolean;
}

export async function startAuthApp(
  databaseUrl: string,
  { realMailer = false }: AuthAppOptions = {},
): Promise<AuthApp> {
  vi.stubEnv('DATABASE_URL', databaseUrl);
  vi.stubEnv('LOG_LEVEL', 'silent');
  vi.stubEnv('APP_ORIGIN', APP_ORIGIN);
  vi.stubEnv('SIGNUP_ALLOWLIST', ALLOWED_EMAIL);
  const fakes = {
    google: new FakeOAuthClient(),
    github: new FakeOAuthClient(),
  };
  const clients: OAuthClients = fakes;
  const mailer = new FakeMailer();
  const inviteMailer = new FakeInviteMailer();
  const builder = Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(OAUTH_CLIENTS)
    .useValue(clients)
    .overrideProvider(INVITE_MAILER)
    .useValue(inviteMailer);
  const moduleRef = await (
    realMailer ? builder : builder.overrideProvider(MAILER).useValue(mailer)
  ).compile();
  const app = moduleRef.createNestApplication({ logger: false });
  await app.listen(0);
  return {
    app,
    baseUrl: await app.getUrl(),
    fakes,
    mailer,
    mails: inviteMailer.sent,
  };
}

/** Set-Cookie에서 이름=값만 모은다 (빈 값은 지운 쿠키) */
export function cookiesOf(response: Response): Map<string, string> {
  const jar = new Map<string, string>();
  for (const line of response.headers.getSetCookie()) {
    const [pair = ''] = line.split(';');
    const index = pair.indexOf('=');
    jar.set(pair.slice(0, index), pair.slice(index + 1));
  }
  return jar;
}

export function cookieHeader(cookies: Record<string, string | undefined>) {
  return Object.entries(cookies)
    .filter(([, value]) => value)
    .map(([name, value]) => `${name}=${value}`)
    .join('; ');
}
