import { createHash } from 'node:crypto';
import {
  MCP_PATH,
  OAUTH_AUTHORIZE_PATH,
  OAUTH_REGISTER_PATH,
} from '@polaris/schema';
import { expect } from 'vitest';
import { APP_ORIGIN, type AuthApp } from './auth-app.ts';
import type { TeamFixture } from './mcp-fixture.ts';

export const OAUTH_REDIRECT_URI = 'http://127.0.0.1:49152/callback';
export const OAUTH_VERIFIER = 'test-pkce-verifier-'.repeat(3);
export const OAUTH_CHALLENGE = createHash('sha256')
  .update(OAUTH_VERIFIER)
  .digest('base64url');
export const OAUTH_RESOURCE = `${APP_ORIGIN}${MCP_PATH}`;

const OK = 200;
const CREATED = 201;

export const authorizeQs = (clientId: string, extra?: Record<string, string>) =>
  new URLSearchParams({
    response_type: 'code',
    client_id: clientId,
    redirect_uri: OAUTH_REDIRECT_URI,
    code_challenge: OAUTH_CHALLENGE,
    code_challenge_method: 'S256',
    state: 'state-123',
    ...extra,
  }).toString();

export function postOAuthJson(
  auth: AuthApp,
  path: string,
  body: unknown,
  cookie?: string,
) {
  return fetch(`${auth.baseUrl}${path}`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      ...(cookie ? { cookie } : {}),
    },
    body: JSON.stringify(body),
  });
}

export async function registerDcrClient(
  auth: AuthApp,
  name = 'Test AI Client',
): Promise<string> {
  const res = await postOAuthJson(auth, OAUTH_REGISTER_PATH, {
    client_name: name,
    redirect_uris: ['http://127.0.0.1/callback'],
  });
  expect(res.status).toBe(CREATED);
  const body = (await res.json()) as { client_id: string };
  expect(body.client_id.startsWith('dcr_')).toBe(true);
  return body.client_id;
}

export async function approveAuthCode(
  auth: AuthApp,
  target: { team: TeamFixture; cookie: string; clientId: string },
  state = 'state-123',
): Promise<string> {
  const res = await postOAuthJson(
    auth,
    `${OAUTH_AUTHORIZE_PATH}/decision`,
    {
      decision: 'approve',
      clientId: target.clientId,
      redirectUri: OAUTH_REDIRECT_URI,
      state,
      codeChallenge: OAUTH_CHALLENGE,
      resource: OAUTH_RESOURCE,
      workspaceSlug: target.team.slug,
      projectIds: [target.team.projectDirectId],
      scopes: ['read', 'qa:write'],
    },
    target.cookie,
  );
  expect(res.status).toBe(OK);
  const { redirectTo } = (await res.json()) as { redirectTo: string };
  const url = new URL(redirectTo);
  expect(url.searchParams.get('state')).toBe(state);
  const code = url.searchParams.get('code');
  expect(code).toBeTruthy();
  return code ?? '';
}
