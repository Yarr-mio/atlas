import { createHash, randomBytes } from 'node:crypto';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import type { APIRequestContext, APIResponse } from '@playwright/test';
import { E2E } from '@/support/env.ts';
import { expect, test } from '@/support/fixtures.ts';

const EXPECTED_TOOL_COUNT = 38;
const PROTOCOL_VERSION = '2025-11-25';
const CALLBACK_PATH = '/callback';

interface CallbackServer {
  redirectUri: string;
  waitForCode: Promise<{ code: string; state: string }>;
  close: () => Promise<void>;
}

interface ProtectedResourceMetadata {
  resource: string;
  authorization_servers: string[];
  scopes_supported: string[];
  bearer_methods_supported: string[];
}

interface AuthServerMetadata {
  authorization_endpoint: string;
  token_endpoint: string;
  registration_endpoint: string;
  revocation_endpoint: string;
  code_challenge_methods_supported: string[];
}

async function startCallbackServer(): Promise<CallbackServer> {
  let resolveCode: (value: { code: string; state: string }) => void = () => {};
  const waitForCode = new Promise<{ code: string; state: string }>(
    (resolve) => {
      resolveCode = resolve;
    },
  );
  const server = createServer((req, res) => {
    const url = new URL(req.url ?? '/', 'http://127.0.0.1');
    if (url.pathname !== CALLBACK_PATH) {
      res.writeHead(404).end();
      return;
    }
    const code = url.searchParams.get('code') ?? '';
    const state = url.searchParams.get('state') ?? '';
    res.writeHead(200, { 'content-type': 'text/plain; charset=utf-8' });
    res.end('ok');
    resolveCode({ code, state });
  });
  await new Promise<void>((resolve) =>
    server.listen(0, '127.0.0.1', () => resolve()),
  );
  const { port } = server.address() as AddressInfo;
  return {
    redirectUri: `http://127.0.0.1:${port}${CALLBACK_PATH}`,
    waitForCode,
    close: () => new Promise<void>((resolve) => server.close(() => resolve())),
  };
}

function createPkcePair() {
  const verifier = randomBytes(32).toString('base64url');
  const challenge = createHash('sha256').update(verifier).digest('base64url');
  const state = randomBytes(16).toString('base64url');
  return { verifier, challenge, state };
}

async function parseMcpResponse(res: APIResponse): Promise<{
  result?: Record<string, unknown>;
}> {
  const contentType = res.headers()['content-type'] ?? '';
  if (contentType.includes('text/event-stream')) {
    const text = await res.text();
    const dataLine = text.split('\n').find((line) => line.startsWith('data: '));
    if (!dataLine) {
      throw new Error(`SSE 응답에 data 라인이 없음: ${text}`);
    }
    return JSON.parse(dataLine.slice('data: '.length)) as {
      result?: Record<string, unknown>;
    };
  }
  return (await res.json()) as { result?: Record<string, unknown> };
}

async function postMcp(
  request: APIRequestContext,
  body: Record<string, unknown>,
  token?: string,
) {
  return request.post(`${E2E.webUrl}/mcp`, {
    headers: {
      accept: 'application/json, text/event-stream',
      ...(token ? { authorization: `Bearer ${token}` } : {}),
    },
    data: body,
  });
}

async function discoverMetadata(request: APIRequestContext) {
  const challengeRes = await postMcp(request, {
    jsonrpc: '2.0',
    id: 1,
    method: 'initialize',
    params: {
      protocolVersion: PROTOCOL_VERSION,
      capabilities: {},
      clientInfo: { name: 'polaris-e2e', version: '0.1.0' },
    },
  });
  expect(challengeRes.status()).toBe(401);
  expect(challengeRes.headers()['www-authenticate']).toContain(
    'resource_metadata=',
  );

  const [basePr, aliasPr, asRes] = await Promise.all([
    request.get(`${E2E.webUrl}/.well-known/oauth-protected-resource`),
    request.get(`${E2E.webUrl}/.well-known/oauth-protected-resource/mcp`),
    request.get(`${E2E.webUrl}/.well-known/oauth-authorization-server`),
  ]);
  expect(basePr.status()).toBe(200);
  expect(aliasPr.status()).toBe(200);
  expect(asRes.status()).toBe(200);

  const prMeta = (await basePr.json()) as ProtectedResourceMetadata;
  expect(await aliasPr.json()).toEqual(prMeta);
  expect(prMeta.resource).toBe(`${E2E.webUrl}/mcp`);

  const asMeta = (await asRes.json()) as AuthServerMetadata;
  expect(asMeta.code_challenge_methods_supported).toContain('S256');
  return { prMeta, asMeta };
}

async function verifyMcpSession(
  request: APIRequestContext,
  accessToken: string,
  expectedWs: string,
  expectedProjectKey: string,
) {
  const initRes = await postMcp(
    request,
    {
      jsonrpc: '2.0',
      id: 1,
      method: 'initialize',
      params: {
        protocolVersion: PROTOCOL_VERSION,
        capabilities: {},
        clientInfo: { name: 'polaris-e2e', version: '0.1.0' },
      },
    },
    accessToken,
  );
  expect(initRes.status()).toBe(200);
  const init = await parseMcpResponse(initRes);
  expect(init.result?.['serverInfo']).toMatchObject({ name: 'polaris-atlas' });
  expect(init.result?.['instructions']).toContain('get_context');

  const listRes = await postMcp(
    request,
    { jsonrpc: '2.0', id: 2, method: 'tools/list' },
    accessToken,
  );
  expect(listRes.status()).toBe(200);
  const list = await parseMcpResponse(listRes);
  const tools = (list.result?.['tools'] ?? []) as { name: string }[];
  expect(tools).toHaveLength(EXPECTED_TOOL_COUNT);
  const names = tools.map((tool) => tool.name);
  expect(names).toEqual(
    expect.arrayContaining([
      'get_context',
      'edit_prd',
      'edit_qa_tc',
      'revert_change',
    ]),
  );

  const ctxRes = await postMcp(
    request,
    {
      jsonrpc: '2.0',
      id: 3,
      method: 'tools/call',
      params: { name: 'get_context', arguments: {} },
    },
    accessToken,
  );
  expect(ctxRes.status()).toBe(200);
  const ctxEnv = await parseMcpResponse(ctxRes);
  const content = (ctxEnv.result?.['content'] ?? []) as { text: string }[];
  const ctxOut = JSON.parse(content[0]?.text ?? '{}') as {
    grant: { grantType: string };
    workspace: { slug: string };
    projects: { key: string }[];
  };
  expect(ctxOut.grant.grantType).toBe('oauth');
  expect(ctxOut.workspace.slug).toBe(expectedWs);
  expect(ctxOut.projects.some((p) => p.key === expectedProjectKey)).toBe(true);
}

test.describe('MCP OAuth 2.1 · Streamable HTTP 실연동', () => {
  test('401 탐색 · DCR · J03 동의 · PKCE 교환 · 38개 도구 · 로테이션 · 폐기', async ({
    page,
    request,
    project,
  }) => {
    const callback = await startCallbackServer();
    try {
      const { prMeta, asMeta } = await discoverMetadata(request);
      const dcrRes = await request.post(asMeta.registration_endpoint, {
        data: {
          client_name: 'Polaris E2E Client',
          redirect_uris: ['http://127.0.0.1/callback'],
        },
      });
      expect(dcrRes.status()).toBe(201);
      const { client_id: clientId } = (await dcrRes.json()) as {
        client_id: string;
      };

      const pkce = createPkcePair();
      const authUrl = new URL(asMeta.authorization_endpoint);
      authUrl.search = new URLSearchParams({
        response_type: 'code',
        client_id: clientId,
        redirect_uri: callback.redirectUri,
        code_challenge: pkce.challenge,
        code_challenge_method: 'S256',
        state: pkce.state,
        resource: prMeta.resource,
        scope: 'read write qa:write',
      }).toString();

      await page.goto(authUrl.toString());
      await expect(
        page.getByRole('heading', { name: 'Polaris E2E Client' }),
      ).toBeVisible();
      await expect(page.getByText('미확인 앱')).toBeVisible();
      await page.getByRole('button', { name: '허용' }).click();

      const { code, state } = await callback.waitForCode;
      expect(state).toBe(pkce.state);
      expect(code).toBeTruthy();

      const tokenRes = await request.post(asMeta.token_endpoint, {
        form: {
          grant_type: 'authorization_code',
          code,
          code_verifier: pkce.verifier,
          redirect_uri: callback.redirectUri,
          client_id: clientId,
          resource: prMeta.resource,
        },
      });
      expect(tokenRes.status()).toBe(200);
      const first = (await tokenRes.json()) as {
        access_token: string;
        refresh_token: string;
      };

      await verifyMcpSession(
        request,
        first.access_token,
        project.ws,
        project.key,
      );

      const rotRes = await request.post(asMeta.token_endpoint, {
        form: {
          grant_type: 'refresh_token',
          refresh_token: first.refresh_token,
          client_id: clientId,
        },
      });
      expect(rotRes.status()).toBe(200);
      const rotated = (await rotRes.json()) as { access_token: string };
      expect(
        (
          await postMcp(
            request,
            { jsonrpc: '2.0', id: 4, method: 'tools/list' },
            first.access_token,
          )
        ).status(),
      ).toBe(401);
      expect(
        (
          await postMcp(
            request,
            { jsonrpc: '2.0', id: 5, method: 'tools/list' },
            rotated.access_token,
          )
        ).status(),
      ).toBe(200);

      const revokeRes = await request.post(asMeta.revocation_endpoint, {
        form: { token: rotated.access_token },
      });
      expect(revokeRes.status()).toBe(200);
      expect(
        (
          await postMcp(
            request,
            { jsonrpc: '2.0', id: 6, method: 'tools/list' },
            rotated.access_token,
          )
        ).status(),
      ).toBe(401);
    } finally {
      await callback.close();
    }
  });
});
