import 'reflect-metadata';
import { randomBytes } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import type { OAuthProvider } from '@polaris/schema';
import { vi } from 'vitest';
import { AppModule } from '@/app.module.ts';
import { INVITE_LINK_KEY_BYTES } from '@/common/env/env.ts';
import { configureHttpBodyLimits } from '@/common/http/body-limit.ts';
import { configureTrustProxy } from '@/common/http/trust-proxy.ts';
import { MAILER, type Mailer, type MailMessage } from '@/infra/mail/index.ts';
import type { StorageSettings } from './test-storage.ts';
import {
  OAUTH_CLIENTS,
  type OAuthClient,
  type OAuthClients,
  type ProviderProfile,
} from '@/modules/auth/oauth/oauth-client.ts';

export const APP_ORIGIN = 'http://app.test';
export const ALLOWED_EMAIL = 'owner@example.com';
/** 파일을 실제로 주고받지 않는 테스트의 버킷 이름(presigned URL은 네트워크 없이 만든다) */
const UNUSED_BUCKET = 'polaris-unused';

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

  /** 마지막에 보낸 메일의 초대 수락 링크 */
  lastInviteUrl(): string {
    const text = this.sent.at(-1)?.text ?? '';
    return /http\S+\/invite\/\S+/.exec(text)?.[0] ?? '';
  }
}

export interface AuthApp {
  app: INestApplication;
  baseUrl: string;
  fakes: Record<OAuthProvider, FakeOAuthClient>;
  mailer: FakeMailer;
}

export interface AuthAppOptions {
  /** 가짜 대신 설정(MAIL_TRANSPORT)대로 실제 발송한다 */
  realMailer?: boolean;
  /** 실제 S3 호환 저장소(MinIO) 설정 */
  storage?: StorageSettings;
  /** PUBLIC_SIGNUP 값. 비우면 환경 변수를 지워 서버 기본값으로 둔다 */
  publicSignup?: string;
  /** TRUST_PROXY_HOPS 값. 비우면 프록시를 믿지 않는다 */
  trustProxyHops?: number;
  /** provider를 이 값으로 바꾼다 */
  overrides?: readonly { provide: unknown; useValue: unknown }[];
}

export async function startAuthApp(
  databaseUrl: string,
  {
    realMailer = false,
    storage,
    publicSignup,
    trustProxyHops,
    overrides = [],
  }: AuthAppOptions = {},
): Promise<AuthApp> {
  vi.stubEnv('DATABASE_URL', databaseUrl);
  vi.stubEnv('LOG_LEVEL', 'silent');
  vi.stubEnv('APP_ORIGIN', APP_ORIGIN);
  vi.stubEnv('SIGNUP_ALLOWLIST', ALLOWED_EMAIL);
  vi.stubEnv('PUBLIC_SIGNUP', publicSignup);
  vi.stubEnv(
    'INVITE_LINK_KEY',
    randomBytes(INVITE_LINK_KEY_BYTES).toString('base64'),
  );
  vi.stubEnv('S3_BUCKET', UNUSED_BUCKET);
  for (const [name, value] of Object.entries<string>(storage ?? {})) {
    vi.stubEnv(name, value);
  }
  const fakes = {
    google: new FakeOAuthClient(),
    github: new FakeOAuthClient(),
  };
  const clients: OAuthClients = fakes;
  const mailer = new FakeMailer();
  const builder = overrides.reduce(
    (current, { provide, useValue }) =>
      current.overrideProvider(provide).useValue(useValue),
    Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(OAUTH_CLIENTS)
      .useValue(clients),
  );
  const moduleRef = await (
    realMailer ? builder : builder.overrideProvider(MAILER).useValue(mailer)
  ).compile();
  const app = moduleRef.createNestApplication<NestExpressApplication>({
    logger: false,
    forceCloseConnections: true,
  });
  configureHttpBodyLimits(app);
  configureTrustProxy(app, trustProxyHops);
  await app.listen(0);
  return {
    app,
    baseUrl: await app.getUrl(),
    fakes,
    mailer,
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
