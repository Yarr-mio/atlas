import { HttpStatus, Inject, Injectable, Optional } from '@nestjs/common';
import { OAuthClientKind } from '@polaris/schema';
import { newRandomToken } from '@/common/crypto/token.ts';
import { Database, type Prisma } from '@/infra/prisma/index.ts';
import { type CimdFetcher, fetchPinned } from '@/modules/oauth/cimd-fetch.ts';
import {
  CIMD_DNS_LOOKUP,
  defaultDnsLookup,
  type DnsAddress,
  type DnsLookupLike,
  parseCimdJson,
  readResponseTextWithLimit,
  resolvePublicCimdAddresses,
} from '@/modules/oauth/cimd-net.ts';
import { OAuthProtocolError } from '@/modules/oauth/oauth-error.ts';
import { isValidRedirectUri, UrlScheme } from '@/modules/oauth/pkce.ts';

export const CIMD_FETCHER = Symbol('CIMD_FETCHER');

const DCR_PREFIX = 'dcr_';
const DCR_UNUSED_TTL_MS = 86_400_000;
const CIMD_CACHE_TTL_MS = 3_600_000;
const CIMD_FETCH_TIMEOUT_MS = 5_000;
const CIMD_MAX_BYTES = 65_536;
const CLIENT_NAME_MAX = 120;
const REDIRECT_URIS_MAX = 20;
/**
 * 보이지 않거나 글자 순서 · 줄을 바꾸는 문자(제어 · 서식 · 줄 구분 · 한글 채움).
 * 동의 화면에서 다른 앱 이름이나 배지처럼 보이게 만들 수 있어 이름에 받지 않는다
 */
const HIDDEN_NAME_CHARS = /[\p{Cc}\p{Cf}\p{Zl}\p{Zp}\u115F\u1160\u3164\uFFA0]/u;
const NAME_SPACES = /\s+/gu;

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
  if (HIDDEN_NAME_CHARS.test(trimmed)) {
    throw new OAuthProtocolError(
      'invalid_client_metadata',
      'client_name에 줄바꿈이나 보이지 않는 문자를 쓸 수 없습니다.',
    );
  }
  return trimmed.replace(NAME_SPACES, ' ');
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
  private readonly fetcher: CimdFetcher;
  private readonly dnsLookup: DnsLookupLike;

  constructor(
    @Inject(Database) db: Database,
    @Optional() @Inject(CIMD_FETCHER) fetcher?: CimdFetcher,
    @Optional() @Inject(CIMD_DNS_LOOKUP) dnsLookup?: DnsLookupLike,
  ) {
    this.db = db;
    this.fetcher = fetcher ?? fetchPinned;
    this.dnsLookup = dnsLookup ?? defaultDnsLookup;
  }

  async registerDcr(rawBody: unknown): Promise<DcrClientResponse> {
    const body = asRecord(rawBody);
    const redirectUris = parseRedirectUris(body['redirect_uris']);
    const clientName = parseClientName(body['client_name']);
    const clientUri = asOptionalHttpsUrl(body['client_uri']);
    const logoUri = asOptionalHttpsUrl(body['logo_uri']);
    const clientId = `${DCR_PREFIX}${newRandomToken()}`;
    const metadata = {
      client_name: clientName,
      redirect_uris: redirectUris,
      grant_types: ['authorization_code', 'refresh_token'],
      response_types: ['code'],
      token_endpoint_auth_method: 'none' as const,
      ...(clientUri ? { client_uri: clientUri } : {}),
      ...(logoUri ? { logo_uri: logoUri } : {}),
    };

    await this.db.global.oAuthClient.create({
      data: {
        clientId,
        kind: OAuthClientKind.enum.dcr,
        clientName,
        clientUri,
        logoUri,
        redirectUris,
        metadataJson: metadata,
        verified: false,
        expiresAt: new Date(Date.now() + DCR_UNUSED_TTL_MS),
      },
    });

    return { client_id: clientId, ...metadata };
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

  async markDcrUsed(clientId: string): Promise<void> {
    if (!clientId.startsWith(DCR_PREFIX)) {
      return;
    }
    await this.db.global.oAuthClient.updateMany({
      where: { clientId, expiresAt: { not: null } },
      data: { expiresAt: null },
    });
  }

  /**
   * before 이전에 만료된 등록을 지운다. 직접 등록한(DCR) 앱은 한 번 연결하면 만료일이 없어져 남는다.
   * 앱 정보 주소(CIMD)로 온 앱은 캐시라서, 지워도 다음에 연결할 때 다시 조회한다
   */
  async deleteExpired(before: Date): Promise<number> {
    const { count } = await this.db.global.oAuthClient.deleteMany({
      where: { expiresAt: { lt: before } },
    });
    return count;
  }

  private async fetchAndCacheCimd(
    clientId: string,
  ): Promise<ResolvedOAuthClient> {
    const addresses = await resolvePublicCimdAddresses(
      clientId,
      this.dnsLookup,
    );
    const rawText = await this.readCimdText(clientId, addresses);
    const body = parseCimdJson(rawText, clientId);
    const clientName = parseClientName(body['client_name']);
    const redirectUris = parseRedirectUris(body['redirect_uris']);
    const clientUri = asOptionalHttpsUrl(body['client_uri']);
    const logoUri = asOptionalHttpsUrl(body['logo_uri']);
    const expiresAt = new Date(Date.now() + CIMD_CACHE_TTL_MS);
    const metadataJson = {
      client_id: clientId,
      client_name: clientName,
      redirect_uris: redirectUris,
      ...(clientUri ? { client_uri: clientUri } : {}),
      ...(logoUri ? { logo_uri: logoUri } : {}),
    } as Prisma.InputJsonValue;

    // CIMD는 도메인만 소유 증명이 되므로 직접 관리 허용 목록(static) 외에는 verified=false로 둔다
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
        verified: false,
        expiresAt,
      },
      update: {
        clientName,
        clientUri,
        logoUri,
        redirectUris,
        metadataJson,
        verified: false,
        expiresAt,
      },
    });
    return toResolved(saved);
  }

  private async readCimdText(
    url: string,
    addresses: readonly DnsAddress[],
  ): Promise<string> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), CIMD_FETCH_TIMEOUT_MS);
    try {
      const response = await this.fetcher(url, {
        addresses,
        signal: controller.signal,
      });
      if (!response.ok) {
        throw new OAuthProtocolError(
          'invalid_client_metadata',
          '클라이언트 메타데이터 문서를 가져오지 못했습니다.',
        );
      }
      return await readResponseTextWithLimit(response, CIMD_MAX_BYTES, () =>
        controller.abort(),
      );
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
      controller.abort();
    }
  }
}
