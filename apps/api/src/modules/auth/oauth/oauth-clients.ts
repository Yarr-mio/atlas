import type { Env } from '@/common/env/env.ts';
import { GitHubClient } from '@/modules/auth/oauth/github.client.ts';
import { GoogleClient } from '@/modules/auth/oauth/google.client.ts';
import type { OAuthClients } from '@/modules/auth/oauth/oauth-client.ts';

/** 환경 변수에 키가 있는 제공자만 만든다 */
export function createOAuthClients(env: Env): OAuthClients {
  const clients: OAuthClients = {};
  if (env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET) {
    clients.google = new GoogleClient(
      env.GOOGLE_CLIENT_ID,
      env.GOOGLE_CLIENT_SECRET,
    );
  }
  if (env.GITHUB_CLIENT_ID && env.GITHUB_CLIENT_SECRET) {
    clients.github = new GitHubClient(
      env.GITHUB_CLIENT_ID,
      env.GITHUB_CLIENT_SECRET,
    );
  }
  return clients;
}
