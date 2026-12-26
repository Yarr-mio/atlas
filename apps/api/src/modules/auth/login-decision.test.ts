import { describe, expect, it } from 'vitest';
import { decideLogin, type LoginFacts } from '@/modules/auth/login-decision.ts';

const OFF: LoginFacts = {
  verifiedEmail: 'a@example.com',
  identityOwnerId: null,
  linkingUserId: null,
  emailOwnerId: null,
  invite: null,
  allowlisted: false,
  publicSignup: false,
};
const ON: LoginFacts = { ...OFF, publicSignup: true };

describe.each([
  { signup: '꺼짐', NONE: OFF },
  { signup: '켜짐', NONE: ON },
])('decideLogin (로그인 판정 순서) · 공개 가입 $signup', ({ NONE }) => {
  it('인증된 이메일이 없으면 무엇보다 먼저 거부한다 (AC-4)', () => {
    expect(
      decideLogin({ ...NONE, verifiedEmail: null, identityOwnerId: 'u1' }),
    ).toEqual({ kind: 'reject', reason: 'verified_email_required' });
  });

  it('이미 있는 수단이면 그 user로 로그인한다 (AC-1)', () => {
    expect(
      decideLogin({ ...NONE, identityOwnerId: 'u1', emailOwnerId: 'u2' }),
    ).toEqual({ kind: 'login', userId: 'u1' });
  });

  it('연결 흐름이면 이메일이 달라도 현재 user에 연결한다 (AC-3)', () => {
    expect(
      decideLogin({ ...NONE, linkingUserId: 'u1', emailOwnerId: 'u2' }),
    ).toEqual({
      kind: 'link',
      userId: 'u1',
      email: 'a@example.com',
      alreadyLinked: false,
    });
  });

  it('연결하려는 수단이 다른 계정 것이면 거부한다 (AC-3)', () => {
    expect(
      decideLogin({ ...NONE, linkingUserId: 'u1', identityOwnerId: 'u2' }),
    ).toEqual({ kind: 'reject', reason: 'identity_taken' });
  });

  it('이미 내 수단이면 연결된 것으로 본다', () => {
    expect(
      decideLogin({ ...NONE, linkingUserId: 'u1', identityOwnerId: 'u1' }),
    ).toEqual({
      kind: 'link',
      userId: 'u1',
      email: 'a@example.com',
      alreadyLinked: true,
    });
  });

  it('같은 이메일의 다른 수단은 합치지 않고 거부한다 (AC-2)', () => {
    expect(
      decideLogin({ ...NONE, emailOwnerId: 'u1', allowlisted: true }),
    ).toEqual({ kind: 'reject', reason: 'email_taken' });
  });

  it('초대 링크가 있으면 이메일과 상관없이 가입 후 초대 수락으로 간다 (AC-6)', () => {
    expect(
      decideLogin({ ...NONE, invite: { email: null }, allowlisted: true }),
    ).toEqual({
      kind: 'signup',
      email: 'a@example.com',
      next: 'accept_invite',
    });
  });

  it('이메일 초대는 초대받은 주소(대소문자 무시)일 때만 가입한다 (AC-5)', () => {
    expect(
      decideLogin({ ...NONE, invite: { email: 'A@Example.com' } }),
    ).toEqual({
      kind: 'signup',
      email: 'a@example.com',
      next: 'accept_invite',
    });
  });

  it('이메일 초대와 다른 주소면 가입하지 않고 K03으로 막는다', () => {
    expect(
      decideLogin({
        ...NONE,
        invite: { email: 'b@example.com' },
        allowlisted: true,
      }),
    ).toEqual({ kind: 'reject', reason: 'invite_email_mismatch' });
  });

  it('이미 있는 수단이면 이메일 초대 주소가 달라도 로그인한다 (수락 단계에서 K03)', () => {
    expect(
      decideLogin({
        ...NONE,
        identityOwnerId: 'u1',
        invite: { email: 'b@example.com' },
      }),
    ).toEqual({ kind: 'login', userId: 'u1' });
  });

  it('허용 목록이면 가입 후 팀 만들기로 간다 (AC-8)', () => {
    expect(decideLogin({ ...NONE, allowlisted: true })).toEqual({
      kind: 'signup',
      email: 'a@example.com',
      next: 'create_team',
    });
  });
});

describe('decideLogin · 초대도 허용 목록도 없는 첫 로그인 (AC-8)', () => {
  it('공개 가입이 꺼져 있으면 초대가 필요하다', () => {
    expect(decideLogin(OFF)).toEqual({
      kind: 'reject',
      reason: 'invite_required',
    });
  });

  it('공개 가입이 켜져 있으면 가입 후 팀 만들기로 간다', () => {
    expect(decideLogin(ON)).toEqual({
      kind: 'signup',
      email: 'a@example.com',
      next: 'create_team',
    });
  });
});
