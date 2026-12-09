import { z } from 'zod';
import type {
  OAuthClient,
  ProviderProfile,
} from '@/modules/auth/oauth/oauth-client.ts';
import { bearer, fetchProvider } from '@/modules/auth/oauth/oauth-http.ts';

const AUTHORIZE_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
const TOKEN_URL = 'https://oauth2.googleapis.com/token';
const USERINFO_URL = 'https://openidconnect.googleapis.com/v1/userinfo';
const SCOPE = 'openid email profile';

const TokenResponse = z.object({ access_token: z.string() });
const UserInfo = z.object({
  sub: z.string(),
  email: z.string().optional(),
  email_verified: z.boolean().optional(),
  name: z.string().optional(),
  picture: z.string().optional(),
});

/** Google OpenID Connect. 인증된 이메일은 email_verified로 판단한다 */
export class GoogleClient implements OAuthClient {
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
      response_type: 'code',
      scope: SCOPE,
      state,
      prompt: 'select_account',
    });
    return `${AUTHORIZE_URL}?${params.toString()}`;
  }

  async exchange(code: string, redirectUri: string): Promise<ProviderProfile> {
    const token = await fetchProvider(
      TOKEN_URL,
      {
        method: 'POST',
        body: new URLSearchParams({
          code,
          client_id: this.clientId,
          client_secret: this.clientSecret,
          redirect_uri: redirectUri,
          grant_type: 'authorization_code',
        }),
      },
      TokenResponse,
    );
    const info = await fetchProvider(
      USERINFO_URL,
      { headers: bearer(token.access_token) },
      UserInfo,
    );
    return {
      providerUserId: info.sub,
      verifiedEmail: info.email_verified ? (info.email ?? null) : null,
      name: info.name ?? null,
      avatarUrl: info.picture ?? null,
    };
  }
}
