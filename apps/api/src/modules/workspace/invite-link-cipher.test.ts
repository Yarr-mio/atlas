import { randomBytes } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { INVITE_LINK_KEY_BYTES } from '@/common/env/env.ts';
import {
  openInviteToken,
  sealInviteToken,
} from '@/modules/workspace/invite-link-cipher.ts';
import { newInviteToken } from '@/modules/workspace/invite-token.ts';

const WS = '0193a000-0000-7000-8000-000000000001';
const OTHER_WS = '0193a000-0000-7000-8000-000000000002';

function newKey(): Buffer {
  return randomBytes(INVITE_LINK_KEY_BYTES);
}

describe('초대 링크 토큰 암호화 (F05 복사)', () => {
  it('같은 키 · 같은 팀이면 원래 토큰으로 풀린다', () => {
    const key = newKey();
    const token = newInviteToken();
    const sealed = sealInviteToken(key, token, WS);
    expect(openInviteToken(key, sealed, WS)).toBe(token);
  });

  it('암호문에 평문 토큰이 없고, 같은 토큰도 매번 다르게 암호화한다', () => {
    const key = newKey();
    const token = newInviteToken();
    const first = sealInviteToken(key, token, WS);
    expect(first).not.toContain(token);
    expect(sealInviteToken(key, token, WS)).not.toBe(first);
  });

  it('다른 키 · 다른 팀 · 바뀐 값 · 망가진 값은 null', () => {
    const key = newKey();
    const sealed = sealInviteToken(key, newInviteToken(), WS);
    expect(openInviteToken(newKey(), sealed, WS)).toBeNull();
    expect(openInviteToken(key, sealed, OTHER_WS)).toBeNull();
    const raw = Buffer.from(sealed, 'base64url');
    raw[raw.length - 1] = (raw[raw.length - 1] ?? 0) ^ 1;
    expect(openInviteToken(key, raw.toString('base64url'), WS)).toBeNull();
    expect(openInviteToken(key, 'short', WS)).toBeNull();
  });
});
