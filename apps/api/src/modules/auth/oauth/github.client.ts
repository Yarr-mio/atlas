import { z } from 'zod';
import type {
  OAuthClient,
  ProviderProfile,
} from '@/modules/auth/oauth/oauth-client.ts';
import { bearer, fetchProvider } from '@/modules/auth/oauth/oauth-http.ts';

const AUTHORIZE_URL = 'https://github.com/login/oauth/authorize';
const TOKEN_URL = 'https://github.com/login/oauth/access_token';
const USER_URL = 'https://api.github.com/user';
const EMAILS_URL = 'https://api.github.com/user/emails';
/** /user/emails를 읽으려면 user:email이 필요하다 */
const SCOPE = 'read:user user:email';

const TokenResponse = z.object({ access_token: z.string() });
const GitHubUser = z.object({
  id: z.number(),
  login: z.string(),
  name: z.string().nullable().optional(),
  avatar_url: z.string().nullable().optional(),
});
const GitHubEmails = z.array(
  z.object({ email: z.string(), primary: z.boolean(), verified: z.boolean() }),
);

/** GitHub OAuth App. 인증된 주 이메일만 쓴다 (AC-4) */
export class GitHubClient implements OAuthClient {
  private readonly clientId: string;
  private readonly clientSecret: string;

  constructor(clientId: string, clientSecret: string) {
    this.clientId = clientId;
    this.clientSecret = clientSecret;
  }

  authorizationUrl(state: string, redirectUri: string): string {
    const params = new URLSearchParams({
      client_id: this.clientId,
      redirect_uri: redirectUri,
      scope: SCOPE,
      state,
      allow_signup: 'true',
    });
    return `${AUTHORIZE_URL}?${params.toString()}`;
  }

  async exchange(code: string, redirectUri: string): Promise<ProviderProfile> {
    const token = await fetchProvider(
      TOKEN_URL,
      {
        method: 'POST',
        headers: { accept: 'application/json' },
        body: new URLSearchParams({
          code,
          client_id: this.clientId,
          client_secret: this.clientSecret,
          redirect_uri: redirectUri,
        }),
      },
      TokenResponse,
    );
    const headers = bearer(token.access_token);
    const [user, emails] = await Promise.all([
      fetchProvider(USER_URL, { headers }, GitHubUser),
      fetchProvider(EMAILS_URL, { headers }, GitHubEmails),
    ]);
    const primary = emails.find((e) => e.primary && e.verified);
    return {
      providerUserId: String(user.id),
      verifiedEmail: primary?.email ?? null,
      name: user.name ?? user.login,
      avatarUrl: user.avatar_url ?? null,
    };
  }
}
