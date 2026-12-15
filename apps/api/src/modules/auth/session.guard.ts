import {
  type CanActivate,
  createParamDecorator,
  type ExecutionContext,
  Inject,
  Injectable,
} from '@nestjs/common';
import type { HttpRequest } from '@/common/http/http-types.ts';
import { AuthCookie, readAuthCookie } from '@/modules/auth/auth-cookies.ts';
import {
  type ActiveSession,
  SessionService,
  unauthenticated,
} from '@/modules/auth/session.service.ts';

interface AuthedRequest extends HttpRequest {
  authSession?: ActiveSession;
}

/** 세션 쿠키가 살아 있어야 통과한다. 통과하면 요청에 세션을 붙인다 */
@Injectable()
export class SessionGuard implements CanActivate {
  private readonly sessions: SessionService;

  constructor(@Inject(SessionService) sessions: SessionService) {
    this.sessions = sessions;
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthedRequest>();
    // 리뷰(2026-12-17): 쿠키 → 세션 · 401을 SessionService.require로 옮겼다(문서 연결 인증과 같은 본문)
    request.authSession = await this.sessions.require(
      readAuthCookie(request, AuthCookie.Session),
    );
    return true;
  }
}

/** SessionGuard가 붙인 세션 */
export const CurrentSession = createParamDecorator(
  (_data: unknown, context: ExecutionContext): ActiveSession => {
    const request = context.switchToHttp().getRequest<AuthedRequest>();
    if (!request.authSession) {
      throw unauthenticated();
    }
    return request.authSession;
  },
);
