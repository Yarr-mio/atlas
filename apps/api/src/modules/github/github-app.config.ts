import { createPrivateKey, type KeyObject } from 'node:crypto';
import type { Env } from '@/common/env/env.ts';

/** 레포 연결용 GitHub App 설정(로그인용 OAuth 앱과 다른 앱) */
export interface GitHubAppConfig {
  appId: string;
  slug: string;
  privateKey: KeyObject;
  webhookSecret: string;
  clientId: string;
  clientSecret: string;
  /** 사용자가 여는 웹 주소. 콜백 · 결과 화면이 이 아래에 있다 */
  appOrigin: string;
}

/** 설정이 없으면 null(기능 꺼짐) */
export const GITHUB_APP_CONFIG = Symbol('GITHUB_APP_CONFIG');

type GitHubAppEnv = Pick<
  Env,
  | 'APP_ORIGIN'
  | 'GITHUB_APP_ID'
  | 'GITHUB_APP_SLUG'
  | 'GITHUB_APP_PRIVATE_KEY'
  | 'GITHUB_APP_WEBHOOK_SECRET'
  | 'GITHUB_APP_CLIENT_ID'
  | 'GITHUB_APP_CLIENT_SECRET'
>;

/** 여섯 칸을 모두 채웠는지는 환경 변수 검증(parseEnv)이 본다 */
export function createGitHubAppConfig(
  env: GitHubAppEnv,
): GitHubAppConfig | null {
  const {
    GITHUB_APP_ID: appId,
    GITHUB_APP_SLUG: slug,
    GITHUB_APP_PRIVATE_KEY: privateKey,
    GITHUB_APP_WEBHOOK_SECRET: webhookSecret,
    GITHUB_APP_CLIENT_ID: clientId,
    GITHUB_APP_CLIENT_SECRET: clientSecret,
  } = env;
  if (
    !appId ||
    !slug ||
    !privateKey ||
    !webhookSecret ||
    !clientId ||
    !clientSecret
  ) {
    return null;
  }
  return {
    appId,
    slug,
    privateKey: createPrivateKey(Buffer.from(privateKey, 'base64')),
    webhookSecret,
    clientId,
    clientSecret,
    appOrigin: env.APP_ORIGIN,
  };
}
