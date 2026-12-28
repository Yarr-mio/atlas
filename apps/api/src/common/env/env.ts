import { createPrivateKey } from 'node:crypto';
import { z } from 'zod';

const DEFAULT_PORT = 3000;
const DEFAULT_APP_ORIGIN = 'http://localhost:5173';
const DEFAULT_MAILPIT_URL = 'http://localhost:8025';
const DEFAULT_MAIL_FROM = 'no-reply@polaris.local';
const DEFAULT_MAIL_FROM_NAME = 'Polaris Atlas';
const LIST_SEPARATOR = ',';
/** 이보다 많은 프록시를 거치는 배치는 없다. 오타로 큰 수를 넣는 것을 막는다 */
const MAX_TRUST_PROXY_HOPS = 5;

/** AES-256 키 길이. INVITE_LINK_KEY는 이 길이를 base64로 적은 값 */
export const INVITE_LINK_KEY_BYTES = 32;

/** 쉼표로 나눈 이메일 목록 → 소문자 배열 (빈 값은 버림) */
const EmailList = z
  .string()
  .default('')
  .transform((raw) =>
    raw
      .split(LIST_SEPARATOR)
      .map((email) => email.trim().toLowerCase())
      .filter((email) => email.length > 0),
  );

/** 켜고 끄는 설정. 글자 그대로 true · false만 받는다(1 · yes · 빈 값은 시작 오류) */
const Toggle = z.enum(['true', 'false']);

/** 비어 있으면 설정 안 함으로 본다 (.env.example의 빈 키) */
const OptionalText = z
  .string()
  .optional()
  .transform((value) => (value === '' ? undefined : value));

const OptionalUrl = z
  .union([z.literal(''), z.url()])
  .optional()
  .transform((value) => (value === '' ? undefined : value));

/** 0 이상의 정수를 글자로 적은 값. 비어 있으면 설정 안 함(공백 · true는 시작 오류) */
const OptionalProxyHops = z
  .string()
  .regex(/^\d*$/, { message: '앞에 있는 프록시 수를 숫자로 적는다.' })
  .optional()
  .transform((value) => (value ? Number(value) : undefined))
  .pipe(z.number().max(MAX_TRUST_PROXY_HOPS).optional());

const RSA_KEY_TYPE = 'rsa';

/** base64로 적은 PEM이 RSA 개인키인지 */
function isRsaPrivateKey(encoded: string): boolean {
  try {
    const key = createPrivateKey(Buffer.from(encoded, 'base64'));
    return key.asymmetricKeyType === RSA_KEY_TYPE;
  } catch {
    return false;
  }
}

/** 모두 채우거나 모두 비우는 GitHub App 설정 */
const GITHUB_APP_KEYS = [
  'GITHUB_APP_ID',
  'GITHUB_APP_SLUG',
  'GITHUB_APP_PRIVATE_KEY',
  'GITHUB_APP_WEBHOOK_SECRET',
  'GITHUB_APP_CLIENT_ID',
  'GITHUB_APP_CLIENT_SECRET',
] as const;

export const NodeEnv = z.enum(['development', 'test', 'production']);
export type NodeEnv = z.infer<typeof NodeEnv>;

/** 메일 발송 경로. 운영은 SES, 로컬 · 테스트는 Mailpit (AC-9 세부) */
export const MailTransport = z.enum(['ses', 'mailpit']);
export type MailTransport = z.infer<typeof MailTransport>;

/** 서버 시작 시 검증하는 환경 변수 (API 계약 R-9) */
const EnvSchema = z
  .object({
    NODE_ENV: NodeEnv.default('development'),
    PORT: z.coerce.number().int().positive().default(DEFAULT_PORT),
    LOG_LEVEL: z
      .enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'])
      .default('info'),
    DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
    /** API 앞에 있는 프록시(nginx) 수. 요청자 IP별 한도가 이 값으로 IP를 정한다 */
    TRUST_PROXY_HOPS: OptionalProxyHops,
    /** 사용자가 여는 웹 주소. API는 그 아래 /api로 프록시된다 */
    APP_ORIGIN: z.url().default(DEFAULT_APP_ORIGIN),
    GOOGLE_CLIENT_ID: OptionalText,
    GOOGLE_CLIENT_SECRET: OptionalText,
    GITHUB_CLIENT_ID: OptionalText,
    GITHUB_CLIENT_SECRET: OptionalText,
    /** 레포 연결용 GitHub App(W15-01, docs/github-app.md). 로그인용 GITHUB_CLIENT_ID와 다른 앱이다. 모두 비우면 기능이 꺼진다 */
    GITHUB_APP_ID: OptionalText,
    GITHUB_APP_SLUG: OptionalText,
    /** GitHub가 준 PEM 파일을 base64로 적은 값 */
    GITHUB_APP_PRIVATE_KEY: OptionalText.refine(
      (key) => key === undefined || isRsaPrivateKey(key),
      { message: 'RSA 개인키 PEM 파일을 base64로 적은 값이어야 한다.' },
    ),
    GITHUB_APP_WEBHOOK_SECRET: OptionalText,
    GITHUB_APP_CLIENT_ID: OptionalText,
    GITHUB_APP_CLIENT_SECRET: OptionalText,
    /** 공개 가입 전 초대 없이 가입할 수 있는 이메일 (AC-8) */
    SIGNUP_ALLOWLIST: EmailList,
    /** 켜면 초대 · 허용 목록 없이도 누구나 가입한다. 기본은 꺼짐 (AC-8) */
    PUBLIC_SIGNUP: Toggle.default(Toggle.enum.false).transform(
      (value) => value === Toggle.enum.true,
    ),
    MAIL_TRANSPORT: MailTransport.default(MailTransport.enum.mailpit),
    MAIL_FROM: z.email().default(DEFAULT_MAIL_FROM),
    MAIL_FROM_NAME: z.string().min(1).default(DEFAULT_MAIL_FROM_NAME),
    /** 비우면 AWS SDK 기본 설정(AWS_REGION 등)을 따른다 */
    SES_REGION: OptionalText,
    MAILPIT_URL: z.url().default(DEFAULT_MAILPIT_URL),
    /** 초대 링크 토큰 암호화 키(AES-256-GCM, 32바이트 base64). F05 복사용 */
    INVITE_LINK_KEY: z
      .base64()
      .refine(
        (key) => Buffer.from(key, 'base64').length === INVITE_LINK_KEY_BYTES,
        {
          message: `${INVITE_LINK_KEY_BYTES}바이트를 base64로 적은 값이어야 한다.`,
        },
      ),
    /** 파일 업로드 버킷 (S-10) */
    S3_BUCKET: z.string().min(1),
    /** 비우면 AWS SDK 기본 설정(AWS_REGION 등)을 따른다 */
    S3_REGION: OptionalText,
    /** S3 호환 저장소 주소(로컬 MinIO). 비우면 AWS S3. 채우면 path-style로 부른다 */
    S3_ENDPOINT: OptionalUrl,
    /** 둘 다 비우면 AWS SDK 기본 자격 증명 경로(역할 · 환경 변수) */
    S3_ACCESS_KEY_ID: OptionalText,
    S3_SECRET_ACCESS_KEY: OptionalText,
  })
  .refine(
    (env) =>
      (env.S3_ACCESS_KEY_ID === undefined) ===
      (env.S3_SECRET_ACCESS_KEY === undefined),
    {
      path: ['S3_SECRET_ACCESS_KEY'],
      message:
        'S3_ACCESS_KEY_ID · S3_SECRET_ACCESS_KEY는 둘 다 채우거나 둘 다 비운다.',
    },
  )
  .superRefine((env, ctx) => {
    const missing = GITHUB_APP_KEYS.filter((key) => env[key] === undefined);
    if (missing.length === GITHUB_APP_KEYS.length) {
      return;
    }
    for (const key of missing) {
      ctx.addIssue({
        code: 'custom',
        path: [key],
        message: 'GITHUB_APP_* 여섯 개는 모두 채우거나 모두 비운다.',
      });
    }
  })
  .refine(
    (env) =>
      env.NODE_ENV !== NodeEnv.enum.production ||
      env.MAIL_TRANSPORT === MailTransport.enum.ses,
    {
      path: ['MAIL_TRANSPORT'],
      message: '운영(NODE_ENV=production)에서는 MAIL_TRANSPORT=ses여야 한다.',
    },
  )
  .refine(
    (env) =>
      env.NODE_ENV !== NodeEnv.enum.production ||
      env.TRUST_PROXY_HOPS !== undefined,
    {
      path: ['TRUST_PROXY_HOPS'],
      message:
        '운영(NODE_ENV=production)에서는 앞에 있는 프록시 수를 적는다(프록시가 없으면 0).',
    },
  );

export type Env = z.infer<typeof EnvSchema>;

export function parseEnv(source: NodeJS.ProcessEnv): Env {
  const result = EnvSchema.safeParse(source);
  if (!result.success) {
    throw new Error(
      `환경 변수가 올바르지 않다. apps/api/.env.example을 보라.\n${z.prettifyError(result.error)}`,
    );
  }
  return result.data;
}
