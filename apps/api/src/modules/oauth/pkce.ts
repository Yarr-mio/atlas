import { createHash, timingSafeEqual } from 'node:crypto';
import {
  OAUTH_CODE_CHALLENGE_MAX,
  OAUTH_CODE_CHALLENGE_MIN,
} from '@polaris/schema';

export const UrlScheme = {
  Https: 'https:',
  Http: 'http:',
} as const;

const ROOT_PATH = '/';
const PKCE_VERIFIER_PATTERN = /^[A-Za-z0-9\-._~]+$/;
const LOOPBACK_HOSTS = new Set(['127.0.0.1', 'localhost', '[::1]']);
const IPV4_PART_COUNT = 4;
const IPV4_MAX_OCTET = 255;
const OCTET_10 = 10;
const OCTET_127 = 127;
const OCTET_0 = 0;
const FIXED_PRIVATE_OCTETS = new Set([OCTET_0, OCTET_10, OCTET_127]);
const OCTET_169 = 169;
const OCTET_254 = 254;
const OCTET_192 = 192;
const OCTET_168 = 168;
const OCTET_172 = 172;
const PRIVATE_IPV4_172_MIN = 16;
const PRIVATE_IPV4_172_MAX = 31;
const MIN_URL_PARTS = 2;

export function verifyPkceS256(verifier: string, challenge: string): boolean {
  if (
    verifier.length < OAUTH_CODE_CHALLENGE_MIN ||
    verifier.length > OAUTH_CODE_CHALLENGE_MAX ||
    !PKCE_VERIFIER_PATTERN.test(verifier)
  ) {
    return false;
  }
  const computed = createHash('sha256').update(verifier).digest('base64url');
  const a = Buffer.from(computed);
  const b = Buffer.from(challenge);
  if (a.length !== b.length) {
    return false;
  }
  return timingSafeEqual(a, b);
}

function parseUrl(raw: string): URL | null {
  try {
    return new URL(raw);
  } catch {
    return null;
  }
}

function isLoopbackHost(hostname: string): boolean {
  return LOOPBACK_HOSTS.has(hostname.toLowerCase());
}

/** OAuth 2.1 redirect_uri 검증: HTTPS 또는 루프백 HTTP만 허용, fragment 금지 */
export function isValidRedirectUri(raw: string): boolean {
  const url = parseUrl(raw);
  if (!url || url.hash.length > 0) {
    return false;
  }
  if (url.protocol === UrlScheme.Https) {
    return true;
  }
  return url.protocol === UrlScheme.Http && isLoopbackHost(url.hostname);
}

/** 정확 일치 또는 RFC 8252 §7.3 루프백 동적 포트 일치 */
export function matchesRedirectUri(
  registered: readonly string[],
  requested: string,
): boolean {
  if (registered.includes(requested)) {
    return true;
  }
  const reqUrl = parseUrl(requested);
  if (
    !reqUrl ||
    reqUrl.protocol !== UrlScheme.Http ||
    !isLoopbackHost(reqUrl.hostname) ||
    reqUrl.hash.length > 0
  ) {
    return false;
  }
  return registered.some((candidate) => {
    const regUrl = parseUrl(candidate);
    return (
      regUrl !== null &&
      regUrl.protocol === UrlScheme.Http &&
      regUrl.hostname.toLowerCase() === reqUrl.hostname.toLowerCase() &&
      regUrl.pathname === reqUrl.pathname &&
      regUrl.search === reqUrl.search &&
      regUrl.hash.length === 0
    );
  });
}

function parseIpv4(hostname: string): [number, number] | null {
  const parts = hostname.split('.').map((part) => Number(part));
  const [first, second] = parts;
  if (
    parts.length !== IPV4_PART_COUNT ||
    parts.some((n) => !Number.isInteger(n) || n < OCTET_0 || n > IPV4_MAX_OCTET)
  ) {
    return null;
  }
  return first !== undefined && second !== undefined ? [first, second] : null;
}

function isPrivateIpv4(hostname: string): boolean {
  const pair = parseIpv4(hostname);
  if (!pair) {
    return false;
  }
  const [a, b] = pair;
  if (FIXED_PRIVATE_OCTETS.has(a)) {
    return true;
  }
  const linkLocal = a === OCTET_169 && b === OCTET_254;
  const classC = a === OCTET_192 && b === OCTET_168;
  const classB =
    a === OCTET_172 && b >= PRIVATE_IPV4_172_MIN && b <= PRIVATE_IPV4_172_MAX;
  return linkLocal || classC || classB;
}

function isBlockedHost(host: string): boolean {
  return (
    isLoopbackHost(host) ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    isPrivateIpv4(host) ||
    host.startsWith('[')
  );
}

/** CIMD URL 검증: HTTPS 필수, 사설·루프백·메타데이터 호스트 차단 */
export function isSafeCimdUrl(raw: string): boolean {
  const url = parseUrl(raw);
  if (!url || url.protocol !== UrlScheme.Https || url.hash.length > 0) {
    return false;
  }
  if (url.pathname.length < MIN_URL_PARTS || url.pathname === ROOT_PATH) {
    return false;
  }
  return !isBlockedHost(url.hostname.toLowerCase());
}

export function buildRedirectUrl(
  redirectUri: string,
  params: Record<string, string | null | undefined>,
): string {
  const url = new URL(redirectUri);
  for (const [key, value] of Object.entries(params)) {
    if (value !== null && value !== undefined && value.length > 0) {
      url.searchParams.set(key, value);
    }
  }
  return url.toString();
}
