import { Inject, Injectable } from '@nestjs/common';
import {
  AgentScope,
  MCP_PATH,
  OAUTH_CODE_CHALLENGE_MAX,
  OAUTH_CODE_CHALLENGE_MIN,
  type OAuthConsentContext,
  OAuthConsentDecision,
  type OAuthConsentDecisionInput,
} from '@polaris/schema';
import { newRandomToken, sha256Hex } from '@/common/crypto/token.ts';
import { ENV } from '@/common/env/env.module.ts';
import type { Env } from '@/common/env/env.ts';
import { notFoundError } from '@/common/errors/app-error.ts';
import { Database } from '@/infra/prisma/index.ts';
import { useSecureCookies } from '@/modules/auth/auth-cookies.ts';
import { AccountService } from '@/modules/account/account.service.ts';
import {
  OAuthClientService,
  type ResolvedOAuthClient,
} from '@/modules/oauth/oauth-client.service.ts';
import { OAuthProtocolError } from '@/modules/oauth/oauth-error.ts';
import { buildRedirectUrl, matchesRedirectUri } from '@/modules/oauth/pkce.ts';

const AUTH_CODE_PREFIX = 'oac_';
const AUTH_CODE_TTL_MS = 60_000;
const RESPONSE_TYPE_CODE = 'code';
const PKCE_METHOD_S256 = 'S256';

export interface ValidatedAuthorizeRequest {
  client: ResolvedOAuthClient;
  redirectUri: string;
  state: string;
  codeChallenge: string;
  requestedScopes: AgentScope[];
  resource: string;
}

function queryString(
  query: Record<string, unknown>,
  key: string,
): string | null {
  const value = query[key];
  return typeof value === 'string' && value.trim().length > 0
    ? value.trim()
    : null;
}

function requiredState(query: Record<string, unknown>): string {
  const state = queryString(query, 'state');
  if (!state) {
    throw new OAuthProtocolError('invalid_request', 'state가 필요합니다.');
  }
  return state;
}

function parseScopes(rawScope: string | null): AgentScope[] {
  if (!rawScope) {
    return ['read'];
  }
  const tokens = rawScope.split(/\s+/).filter((token) => token.length > 0);
  if (tokens.length === 0) {
    return ['read'];
  }
  const scopes: AgentScope[] = [];
  for (const token of tokens) {
    const parsed = AgentScope.safeParse(token);
    if (!parsed.success) {
      throw new OAuthProtocolError(
        'invalid_scope',
        `지원하지 않는 권한 범위입니다: ${token}`,
      );
    }
    if (!scopes.includes(parsed.data)) {
      scopes.push(parsed.data);
    }
  }
  return scopes;
}

function normalizeResource(uri: string): string {
  return uri.replace(/\/$/, '');
}

function assertPkceAndResponseType(
  responseType: string | null,
  codeChallenge: string | null,
  method: string | null,
): string {
  if (responseType !== RESPONSE_TYPE_CODE) {
    throw new OAuthProtocolError(
      'invalid_request',
      'response_type은 code만 지원합니다.',
    );
  }
  if (
    !codeChallenge ||
    codeChallenge.length < OAUTH_CODE_CHALLENGE_MIN ||
    codeChallenge.length > OAUTH_CODE_CHALLENGE_MAX ||
    method !== PKCE_METHOD_S256
  ) {
    throw new OAuthProtocolError(
      'invalid_request',
      'PKCE code_challenge와 code_challenge_method=S256이 필수입니다.',
    );
  }
  return codeChallenge;
}

/** OAuth 2.1 인가 요청 검증 · 동의 화면 맥락 · 승인/거부 처리 */
@Injectable()
export class OAuthService {
  /** 인가 서버 식별자(issuer)로도 쓴다. 메타데이터의 issuer와 글자까지 같아야 한다(RFC 9207) */
  readonly appOrigin: string;
  readonly secureCookies: boolean;
  private readonly db: Database;
  private readonly clients: OAuthClientService;
  private readonly account: AccountService;
  private readonly mcpResource: string;

  constructor(
    @Inject(Database) db: Database,
    @Inject(OAuthClientService) clients: OAuthClientService,
    @Inject(AccountService) account: AccountService,
    @Inject(ENV) env: Pick<Env, 'APP_ORIGIN' | 'NODE_ENV'>,
  ) {
    this.db = db;
    this.clients = clients;
    this.account = account;
    this.appOrigin = env.APP_ORIGIN.replace(/\/$/, '');
    this.secureCookies = useSecureCookies(env.NODE_ENV);
    this.mcpResource = `${this.appOrigin}${MCP_PATH}`;
  }

  async validateAuthorizeParams(
    query: Record<string, unknown>,
  ): Promise<ValidatedAuthorizeRequest> {
    const clientId = queryString(query, 'client_id');
    const redirectUri = queryString(query, 'redirect_uri');
    if (!clientId || !redirectUri) {
      throw new OAuthProtocolError(
        'invalid_request',
        'client_id와 redirect_uri가 필요합니다.',
      );
    }
    const client = await this.clients.resolveClient(clientId);
    if (!matchesRedirectUri(client.redirectUris, redirectUri)) {
      throw new OAuthProtocolError(
        'invalid_redirect_uri',
        '등록되지 않은 redirect_uri입니다.',
      );
    }
    const codeChallenge = assertPkceAndResponseType(
      queryString(query, 'response_type'),
      queryString(query, 'code_challenge'),
      queryString(query, 'code_challenge_method'),
    );
    const resource = queryString(query, 'resource') ?? this.mcpResource;
    if (normalizeResource(resource) !== this.mcpResource) {
      throw new OAuthProtocolError(
        'invalid_request',
        '허용되지 않는 resource 대상입니다.',
      );
    }
    return {
      client,
      redirectUri,
      state: requiredState(query),
      codeChallenge,
      requestedScopes: parseScopes(queryString(query, 'scope')),
      resource: this.mcpResource,
    };
  }

  async getConsentContext(
    userId: string,
    query: Record<string, unknown>,
  ): Promise<OAuthConsentContext> {
    const validated = await this.validateAuthorizeParams(query);
    const [me, memberships] = await Promise.all([
      this.account.me(userId),
      this.db.memberships(userId),
    ]);
    const workspaces = await Promise.all(
      memberships.map(async (membership) => {
        const projects = await this.db
          .tenant(membership.workspace.id)
          .project.findMany({
            where: { deletedAt: null },
            orderBy: { createdAt: 'asc' },
            select: { id: true, key: true, name: true },
          });
        return {
          id: membership.workspace.id,
          slug: membership.workspace.slug,
          name: membership.workspace.name,
          role: membership.role,
          projects,
        };
      }),
    );

    return {
      client: {
        clientId: validated.client.clientId,
        clientName: validated.client.clientName,
        clientUri: validated.client.clientUri,
        logoUri: validated.client.logoUri,
        verified: validated.client.verified,
        kind: validated.client.kind,
      },
      user: { id: me.id, name: me.name, email: me.email },
      requestedScopes: validated.requestedScopes,
      resource: validated.resource,
      redirectUri: validated.redirectUri,
      state: validated.state,
      codeChallenge: validated.codeChallenge,
      workspaces,
    };
  }

  async decideConsent(
    userId: string,
    input: OAuthConsentDecisionInput,
  ): Promise<string> {
    const validated = await this.validateAuthorizeParams({
      response_type: RESPONSE_TYPE_CODE,
      client_id: input.clientId,
      redirect_uri: input.redirectUri,
      code_challenge: input.codeChallenge,
      code_challenge_method: PKCE_METHOD_S256,
      state: input.state ?? undefined,
      resource: input.resource,
      scope: input.scopes?.join(' '),
    });

    if (input.decision === OAuthConsentDecision.enum.deny) {
      return buildRedirectUrl(validated.redirectUri, {
        error: 'access_denied',
        state: validated.state,
        iss: this.appOrigin,
      });
    }

    const membership = await this.db.membership(
      input.workspaceSlug ?? '',
      userId,
    );
    if (!membership) {
      throw notFoundError('팀을 찾을 수 없습니다.');
    }
    const workspaceId = membership.workspace.id;
    if (input.projectIds.length > 0) {
      const found = await this.db.tenant(workspaceId).project.count({
        where: { id: { in: input.projectIds }, deletedAt: null },
      });
      if (found !== input.projectIds.length) {
        throw notFoundError('선택한 프로젝트를 찾을 수 없습니다.');
      }
    }

    const rawCode = `${AUTH_CODE_PREFIX}${newRandomToken()}`;
    await this.db.tenant(workspaceId).oAuthAuthCode.create({
      data: {
        codeHash: sha256Hex(rawCode),
        clientId: validated.client.clientId,
        clientName: validated.client.clientName,
        userId,
        workspaceId,
        projectIds: input.projectIds,
        scopes: input.scopes ?? [],
        codeChallenge: validated.codeChallenge,
        resource: validated.resource,
        redirectUri: validated.redirectUri,
        expiresAt: new Date(Date.now() + AUTH_CODE_TTL_MS),
      },
    });
    return buildRedirectUrl(validated.redirectUri, {
      code: rawCode,
      state: validated.state,
      iss: this.appOrigin,
    });
  }
}
