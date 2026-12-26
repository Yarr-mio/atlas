import { FlowMode } from '@/modules/auth/oauth-flow.ts';
import {
  type LoginResult,
  LoginResultKind,
} from '@/modules/auth/login.service.ts';
import { SignupNext } from '@/modules/auth/login-decision.ts';

/** 웹 화면 경로 (apps/web routes와 같다) */
export const WebPath = {
  Home: '/',
  LoginNotice: '/login?notice=1',
  LoginMethods: '/me/settings?tab=login',
  AcceptInvite: '/invite',
  CreateTeam: '/w/new',
} as const;

const NEXT_PATH: Record<SignupNext, string> = {
  [SignupNext.AcceptInvite]: WebPath.AcceptInvite,
  [SignupNext.CreateTeam]: WebPath.CreateTeam,
};

/** 콜백 결과 → 돌아갈 웹 경로. 초대를 열어 둔 채 로그인 · 가입하면 초대 수락(A03), 허용 목록 · 공개 가입은 팀 만들기(A04) */
export function redirectPathOf(mode: FlowMode, result: LoginResult): string {
  switch (result.kind) {
    case LoginResultKind.SignedIn:
      return result.next ? NEXT_PATH[result.next] : WebPath.Home;
    case LoginResultKind.Linked:
      return WebPath.LoginMethods;
    case LoginResultKind.Rejected:
      return mode === FlowMode.enum.link
        ? `${WebPath.LoginMethods}&error=${result.notice.reason}`
        : WebPath.LoginNotice;
  }
}
