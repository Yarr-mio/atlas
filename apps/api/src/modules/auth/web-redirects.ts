import { FlowMode } from '@/modules/auth/oauth-flow.ts';
import {
  type LoginResult,
  LoginResultKind,
} from '@/modules/auth/login.service.ts';

/** 웹 화면 경로 (apps/web routes와 같다) */
export const WebPath = {
  Home: '/',
  LoginNotice: '/login?notice=1',
  LoginMethods: '/me/settings?tab=login',
} as const;

/** 콜백 결과 → 돌아갈 웹 경로. 초대 수락 · 팀 만들기 화면이 생기면(W02-05) next로 나눈다 */
export function redirectPathOf(mode: FlowMode, result: LoginResult): string {
  switch (result.kind) {
    case LoginResultKind.SignedIn:
      return WebPath.Home;
    case LoginResultKind.Linked:
      return WebPath.LoginMethods;
    case LoginResultKind.Rejected:
      return mode === FlowMode.enum.link
        ? `${WebPath.LoginMethods}&error=${result.notice.reason}`
        : WebPath.LoginNotice;
  }
}
