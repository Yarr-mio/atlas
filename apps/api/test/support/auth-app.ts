import 'reflect-metadata';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { OAuthProvider } from '@polaris/schema';
import { vi } from 'vitest';
import { AppModule } from '@/app.module.ts';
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
  mails: InviteMail[];
}

export async function startAuthApp(databaseUrl: string): Promise<AuthApp> {
  vi.stubEnv('DATABASE_URL', databaseUrl);
  vi.stubEnv('LOG_LEVEL', 'silent');
  vi.stubEnv('APP_ORIGIN', APP_ORIGIN);
  vi.stubEnv('SIGNUP_ALLOWLIST', ALLOWED_EMAIL);
  const fakes = {
    google: new FakeOAuthClient(),
    github: new FakeOAuthClient(),
  };
  const clients: OAuthClients = fakes;
  const mailer = new FakeInviteMailer();
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(OAUTH_CLIENTS)
    .useValue(clients)
    .overrideProvider(INVITE_MAILER)
    .useValue(mailer)
    .compile();
  const app = moduleRef.createNestApplication({ logger: false });
  await app.listen(0);
  return { app, baseUrl: await app.getUrl(), fakes, mails: mailer.sent };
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
