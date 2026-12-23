import { HttpStatus, Inject, Injectable, Optional } from '@nestjs/common';
import { OAuthClientKind } from '@polaris/schema';
import { newRandomToken } from '@/common/crypto/token.ts';
import { Database, type Prisma } from '@/infra/prisma/index.ts';
import { OAuthProtocolError } from '@/modules/oauth/oauth-error.ts';
import {
  isSafeCimdUrl,
  isValidRedirectUri,
  UrlScheme,
} from '@/modules/oauth/pkce.ts';

export const CIMD_FETCHER = Symbol('CIMD_FETCHER');

const DCR_PREFIX = 'dcr_';
const CIMD_CACHE_TTL_MS = 3_600_000;
const CIMD_FETCH_TIMEOUT_MS = 5_000;
const CIMD_MAX_BYTES = 65_536;
const CLIENT_NAME_MAX = 120;
const REDIRECT_URIS_MAX = 20;

export interface ResolvedOAuthClient {
  clientId: string;
  kind: OAuthClientKind;
  clientName: string;
  clientUri: string | null;
  logoUri: string | null;
  redirectUris: string[];
  verified: boolean;
}

export interface DcrClientResponse {
  client_id: string;
  client_name: string;
  redirect_uris: string[];
  grant_types: string[];
  response_types: string[];
  token_endpoint_auth_method: 'none';
  client_uri?: string;
  logo_uri?: string;
}

type FetchLike = typeof fetch;

function asRecord(value: unknown): Record<string, unknown> {
  return typeof value === 'object' && value !== null
    ? (value as Record<string, unknown>)
    : {};
}

function asOptionalHttpsUrl(value: unknown): string | null {
  if (typeof value !== 'string' || value.trim().length === 0) {
    return null;
  }
  try {
    const url = new URL(value);
    return url.protocol === UrlScheme.Https ? url.toString() : null;
  } catch {
    return null;
  }
}

function parseRedirectUris(value: unknown): string[] {
  if (
    !Array.isArray(value) ||
    value.length === 0 ||
    value.length > REDIRECT_URIS_MAX
  ) {
    throw new OAuthProtocolError(
      'invalid_redirect_uri',
      'redirect_uris는 1개 이상 20개 이하의 배열이어야 합니다.',
    );
  }
  const uris: string[] = [];
  for (const item of value) {
    if (typeof item !== 'string' || !isValidRedirectUri(item)) {
      throw new OAuthProtocolError(
        'invalid_redirect_uri',
        'redirect_uri는 HTTPS 또는 루프백 HTTP만 허용됩니다.',
      );
    }
    uris.push(item);
  }
  return uris;
}

function parseClientName(value: unknown): string {
  if (typeof value !== 'string') {
    throw new OAuthProtocolError(
      'invalid_client_metadata',
      'client_name이 필요합니다.',
    );
  }
  const trimmed = value.trim();
  if (trimmed.length === 0 || trimmed.length > CLIENT_NAME_MAX) {
    throw new OAuthProtocolError(
      'invalid_client_metadata',
      'client_name은 1자 이상 120자 이하여야 합니다.',
    );
  }
  return trimmed;
}

function toResolved(row: {
  clientId: string;
  kind: string;
  clientName: string;
  clientUri: string | null;
  logoUri: string | null;
  redirectUris: string[];
  verified: boolean;
}): ResolvedOAuthClient {
  return {
    clientId: row.clientId,
    kind: OAuthClientKind.parse(row.kind),
    clientName: row.clientName,
    clientUri: row.clientUri,
    logoUri: row.logoUri,
    redirectUris: row.redirectUris,
    verified: row.verified,
  };
}

/** OAuth 2.1 클라이언트 등록(DCR) 및 CIMD 메타데이터 조회·캐시 */
@Injectable()
export class OAuthClientService {
  private readonly db: Database;
  private readonly fetcher: FetchLike;

  constructor(
    @Inject(Database) db: Database,
    @Optional() @Inject(CIMD_FETCHER) fetcher?: FetchLike,
  ) {
    this.db = db;
    this.fetcher = fetcher ?? globalThis.fetch;
  }

  async registerDcr(rawBody: unknown): Promise<DcrClientResponse> {
    const body = asRecord(rawBody);
    const redirectUris = parseRedirectUris(body['redirect_uris']);
    const clientName = parseClientName(body['client_name']);
    const clientUri = asOptionalHttpsUrl(body['client_uri']);
    const logoUri = asOptionalHttpsUrl(body['logo_uri']);
    const clientId = `${DCR_PREFIX}${newRandomToken()}`;
    const metadataJson = body as Prisma.InputJsonValue;

    await this.db.global.oAuthClient.create({
      data: {
        clientId,
        kind: OAuthClientKind.enum.dcr,
        clientName,
        clientUri,
        logoUri,
        redirectUris,
        metadataJson,
        verified: false,
      },
    });

    return {
      client_id: clientId,
      client_name: clientName,
      redirect_uris: redirectUris,
      grant_types: ['authorization_code', 'refresh_token'],
      response_types: ['code'],
      token_endpoint_auth_method: 'none',
      ...(clientUri ? { client_uri: clientUri } : {}),
      ...(logoUri ? { logo_uri: logoUri } : {}),
    };
  }

  async resolveClient(clientId: string): Promise<ResolvedOAuthClient> {
    const cached = await this.db.global.oAuthClient.findUnique({
      where: { clientId },
    });
    if (
      cached &&
      (cached.expiresAt === null || cached.expiresAt.getTime() > Date.now())
    ) {
      return toResolved(cached);
    }
    if (clientId.startsWith(`${UrlScheme.Https}//`)) {
      return this.fetchAndCacheCimd(clientId);
    }
    throw new OAuthProtocolError(
      'invalid_client',
      '등록되지 않은 OAuth 클라이언트입니다.',
      HttpStatus.BAD_REQUEST,
    );
  }

  private async fetchAndCacheCimd(
    clientId: string,
  ): Promise<ResolvedOAuthClient> {
    if (!isSafeCimdUrl(clientId)) {
      throw new OAuthProtocolError(
        'invalid_client_metadata',
        '허용되지 않는 CIMD 클라이언트 주소입니다.',
      );
    }
    const rawText = await this.readCimdText(clientId);
    const body = this.parseCimdJson(rawText, clientId);
    const clientName = parseClientName(body['client_name']);
    const redirectUris = parseRedirectUris(body['redirect_uris']);
    const clientUri = asOptionalHttpsUrl(body['client_uri']);
    const logoUri = asOptionalHttpsUrl(body['logo_uri']);
    const expiresAt = new Date(Date.now() + CIMD_CACHE_TTL_MS);
    const metadataJson = body as Prisma.InputJsonValue;

    const saved = await this.db.global.oAuthClient.upsert({
      where: { clientId },
      create: {
        clientId,
        kind: OAuthClientKind.enum.cimd,
        clientName,
        clientUri,
        logoUri,
        redirectUris,
        metadataJson,
        verified: true,
        expiresAt,
      },
      update: {
        clientName,
        clientUri,
        logoUri,
        redirectUris,
        metadataJson,
        verified: true,
        expiresAt,
      },
    });
    return toResolved(saved);
  }

  private async readCimdText(url: string): Promise<string> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), CIMD_FETCH_TIMEOUT_MS);
    try {
      const response = await this.fetcher(url, {
        method: 'GET',
        headers: { accept: 'application/json' },
        signal: controller.signal,
        redirect: 'error',
      });
      if (!response.ok) {
        throw new OAuthProtocolError(
          'invalid_client_metadata',
          '클라이언트 메타데이터 문서를 가져오지 못했습니다.',
        );
      }
      const text = await response.text();
      if (Buffer.byteLength(text, 'utf8') > CIMD_MAX_BYTES) {
        throw new OAuthProtocolError(
          'invalid_client_metadata',
          '클라이언트 메타데이터 크기가 제한을 초과했습니다.',
        );
      }
      return text;
    } catch (error) {
      if (error instanceof OAuthProtocolError) {
        throw error;
      }
      throw new OAuthProtocolError(
        'invalid_client_metadata',
        '클라이언트 메타데이터 문서를 가져오지 못했습니다.',
      );
    } finally {
      clearTimeout(timer);
    }
  }

  private parseCimdJson(
    rawText: string,
    clientId: string,
  ): Record<string, unknown> {
    let parsed: unknown;
    try {
      parsed = JSON.parse(rawText);
    } catch {
      throw new OAuthProtocolError(
        'invalid_client_metadata',
        '클라이언트 메타데이터가 올바른 JSON이 아닙니다.',
      );
    }
    const body = asRecord(parsed);
    if (body['client_id'] !== clientId) {
      throw new OAuthProtocolError(
        'invalid_client_metadata',
        '메타데이터의 client_id가 요청 주소와 일치하지 않습니다.',
      );
    }
    return body;
  }
}
