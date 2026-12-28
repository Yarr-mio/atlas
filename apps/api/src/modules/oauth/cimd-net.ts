import { lookup } from 'node:dns/promises';
import { isIP } from 'node:net';
import { OAuthProtocolError } from '@/modules/oauth/oauth-error.ts';
import { isSafeCimdUrl } from '@/modules/oauth/pkce.ts';

export const CIMD_DNS_LOOKUP = Symbol('CIMD_DNS_LOOKUP');

export interface DnsAddress {
  address: string;
  family: number;
}

export type DnsLookupLike = (
  hostname: string,
  options: { all: true },
) => Promise<DnsAddress[]>;

const IPV4_MAPPED_PREFIX = '::ffff:';
const IPV4_PARTS = 4;
const BYTE_0 = 0;
const BYTE_10 = 10;
const BYTE_100 = 100;
const CGNAT_MIN = 64;
const CGNAT_MAX = 127;
const BYTE_127 = 127;
const BYTE_169 = 169;
const BYTE_254 = 254;
const BYTE_172 = 172;
const CLASS_B_MIN = 16;
const CLASS_B_MAX = 31;
const BYTE_192 = 192;
const BYTE_168 = 168;
const BYTE_224 = 224;
const BYTE_MAX = 255;

function parseIpv4Bytes(ip: string): number[] | null {
  const parts = ip.split('.').map((part) => Number(part));
  if (
    parts.length !== IPV4_PARTS ||
    parts.some((n) => !Number.isInteger(n) || n < BYTE_0 || n > BYTE_MAX)
  ) {
    return null;
  }
  return parts;
}

const FIXED_PRIVATE_OCTETS = new Set([BYTE_0, BYTE_10, BYTE_127]);
const IPV6_LOOPBACK_HOSTS = new Set(['::', '::1']);
const PRIVATE_IPV6_PREFIXES = ['fc', 'fd', 'fe8', 'fe9', 'fea', 'feb'] as const;

const PRIVATE_IPV4_RULES: readonly { a: number; minB: number; maxB: number }[] =
  [
    { a: BYTE_100, minB: CGNAT_MIN, maxB: CGNAT_MAX },
    { a: BYTE_169, minB: BYTE_254, maxB: BYTE_254 },
    { a: BYTE_172, minB: CLASS_B_MIN, maxB: CLASS_B_MAX },
    { a: BYTE_192, minB: BYTE_168, maxB: BYTE_168 },
  ];

function isPrivateIpv4Address(ip: string): boolean {
  const parts = parseIpv4Bytes(ip);
  if (!parts) {
    return true;
  }
  const [a = BYTE_0, b = BYTE_0] = parts;
  if (FIXED_PRIVATE_OCTETS.has(a) || a >= BYTE_224) {
    return true;
  }
  return PRIVATE_IPV4_RULES.some(
    (rule) => a === rule.a && b >= rule.minB && b <= rule.maxB,
  );
}

function isPrivateIpv6Address(raw: string): boolean {
  const lower = raw.toLowerCase();
  if (IPV6_LOOPBACK_HOSTS.has(lower)) {
    return true;
  }
  if (lower.startsWith(IPV4_MAPPED_PREFIX)) {
    return isPrivateIpv4Address(lower.slice(IPV4_MAPPED_PREFIX.length));
  }
  return PRIVATE_IPV6_PREFIXES.some((prefix) => lower.startsWith(prefix));
}

/** 사설 · 루프백 · 링크로컬 · CGNAT · 멀티캐스트 IP 여부 */
export function isPrivateIp(ip: string): boolean {
  const version = isIP(ip);
  if (version === IPV4_PARTS) {
    return isPrivateIpv4Address(ip);
  }
  if (version !== 0) {
    return isPrivateIpv6Address(ip);
  }
  return true;
}

export const defaultDnsLookup: DnsLookupLike = (hostname, options) =>
  lookup(hostname, options);

/** CIMD URL 형식과 DNS 해석 결과 IP가 모두 공인 주소인지 검증하고, 그 주소들을 돌려준다 */
export async function resolvePublicCimdAddresses(
  urlString: string,
  lookupFn: DnsLookupLike,
): Promise<DnsAddress[]> {
  if (!isSafeCimdUrl(urlString)) {
    throw new OAuthProtocolError(
      'invalid_client_metadata',
      '허용되지 않는 CIMD 클라이언트 주소입니다.',
    );
  }
  const hostname = new URL(urlString).hostname;
  let addresses: DnsAddress[];
  try {
    addresses = await lookupFn(hostname, { all: true });
  } catch {
    throw new OAuthProtocolError(
      'invalid_client_metadata',
      '클라이언트 메타데이터 호스트를 확인할 수 없습니다.',
    );
  }
  if (
    addresses.length === 0 ||
    addresses.some((entry) => isPrivateIp(entry.address))
  ) {
    throw new OAuthProtocolError(
      'invalid_client_metadata',
      '허용되지 않는 CIMD 클라이언트 주소입니다.',
    );
  }
  return addresses;
}

/** 스트림을 읽으면서 바이트 상한을 넘기면 즉시 중단한다 */
export async function readResponseTextWithLimit(
  response: Response,
  maxBytes: number,
  onLimitExceeded: () => void,
): Promise<string> {
  const contentLengthHeader = response.headers.get('content-length');
  if (contentLengthHeader) {
    const declared = Number(contentLengthHeader);
    if (Number.isFinite(declared) && declared > maxBytes) {
      onLimitExceeded();
      throw new OAuthProtocolError(
        'invalid_client_metadata',
        '클라이언트 메타데이터 크기가 제한을 초과했습니다.',
      );
    }
  }
  const reader = (
    response.body as ReadableStream<Uint8Array> | null
  )?.getReader();
  if (!reader) {
    const text = await response.text();
    if (Buffer.byteLength(text, 'utf8') > maxBytes) {
      throw new OAuthProtocolError(
        'invalid_client_metadata',
        '클라이언트 메타데이터 크기가 제한을 초과했습니다.',
      );
    }
    return text;
  }
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) {
      break;
    }
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel().catch(() => undefined);
      onLimitExceeded();
      throw new OAuthProtocolError(
        'invalid_client_metadata',
        '클라이언트 메타데이터 크기가 제한을 초과했습니다.',
      );
    }
    chunks.push(value);
  }
  return Buffer.concat(chunks, total).toString('utf8');
}

export function parseCimdJson(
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
  if (typeof parsed !== 'object' || parsed === null) {
    throw new OAuthProtocolError(
      'invalid_client_metadata',
      '클라이언트 메타데이터가 올바른 JSON 객체가 아닙니다.',
    );
  }
  const body = parsed as Record<string, unknown>;
  if (body['client_id'] !== clientId) {
    throw new OAuthProtocolError(
      'invalid_client_metadata',
      '메타데이터의 client_id가 요청 주소와 일치하지 않습니다.',
    );
  }
  return body;
}
