import { describe, expect, it } from 'vitest';
import { maskSecrets, SECRET_REMOVED_MARK as MARK } from './secret-text.ts';
import { looksLikeSecret } from './secret-value.ts';

const URL_SAFE =
  'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
const KEYS = 5_000;
const SEED = 20_261_223;
/** 바쁜 CI에서 CPU를 빼앗겨 기다리는 시간까지 넉넉히 둔다 */
const WAIT_MS = 60_000;

/** 씨앗을 고정한 난수(mulberry32). 돌릴 때마다 같은 키가 나온다 */
function randomFrom(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 2 ** 32;
  };
}

function urlSafeKeys(length: number): string[] {
  const random = randomFrom(SEED);
  const letter = () => URL_SAFE.charAt(Math.floor(random() * URL_SAFE.length));
  return Array.from({ length: KEYS }, () =>
    Array.from({ length }, letter).join(''),
  );
}

/** 사람이 지은 이름. 24자가 넘어도 조각마다 소문자 · 대문자 · 숫자가 섞이지 않는다 */
const NAMES = [
  'arn:aws:iam::123456789012:role/AtlasDeployRole-ap-northeast-2',
  'NEXT_PUBLIC_API_BASE_URL',
  'PRODUCTION_API_TOKEN_2026_FOR_ATLAS',
  'my-Service-v2-prod-Seoul1',
  'Atlas-Production-Cluster-Seoul2026',
  'atlas-prod-db-secret-v2-ap-northeast-2',
  'ghcr.io/yarr-mio/atlas-web:v1.24.3-alpine3.20',
  'atlas-api-20261223-5aa82066-linux-amd64',
  'feat/W11-2-04-architecture-environment',
  'feat/W11-2-04-Architecture-Environment',
] as const;
const UUID = '3b241101-e2bb-4255-8caf-4136c566a962';

describe('`-` · `_`가 든 base64url 키(AC-CM-07)', () => {
  /** 글자 수: `token_urlsafe(24)` · `(32)` · `(48)`. 상한은 남아도 되는 비율 */
  it.each([
    { length: 32, limit: 0.01 },
    { length: 43, limit: 0.002 },
    { length: 64, limit: 0.001 },
  ])(
    '$length 글자 키가 남는 비율은 $limit 아래다',
    { timeout: WAIT_MS },
    ({ length, limit }) => {
      const keys = urlSafeKeys(length);
      const kept = keys.filter((key) => !looksLikeSecret(key));
      expect(kept.length / KEYS).toBeLessThan(limit);

      for (const name of ['JWT_SECRET=', 'JWT_SECRET: ', '"jwtSecret": "']) {
        const left = keys.filter(
          (key) => maskSecrets(`${name}${key}`) !== `${name}${MARK}`,
        );
        expect(left.length / KEYS).toBeLessThan(limit);
      }
    },
  );

  it.each([...NAMES, UUID])('이름은 그대로 둔다: %s', (name) => {
    for (const text of [`API_KEY=${name}`, `API_KEY: ${name}`]) {
      expect(maskSecrets(text)).toBe(text);
    }
  });

  it.each(NAMES)('환경 변수 예시로 쓸 수 있다: %s', (name) => {
    expect(looksLikeSecret(name)).toBe(false);
  });
});
