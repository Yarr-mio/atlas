import {
  type CanActivate,
  createParamDecorator,
  type ExecutionContext,
  HttpStatus,
  Inject,
  Injectable,
} from '@nestjs/common';
import { ErrorCode } from '@polaris/schema';
import { AppError } from '@/common/errors/app-error.ts';
import type { HttpRequest } from '@/common/http/http-types.ts';
import { AuthCookie, readAuthCookie } from '@/modules/auth/auth-cookies.ts';
import {
  type ActiveSession,
  SessionService,
} from '@/modules/auth/session.service.ts';

interface AuthedRequest extends HttpRequest {
  authSession?: ActiveSession;
}

const UNAUTHENTICATED_DETAIL = '로그인이 필요합니다.';

/** 세션 쿠키가 살아 있어야 통과한다. 통과하면 요청에 세션을 붙인다 */
@Injectable()
export class SessionGuard implements CanActivate {
  private readonly sessions: SessionService;

  constructor(@Inject(SessionService) sessions: SessionService) {
    this.sessions = sessions;
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthedRequest>();
    const token = readAuthCookie(request, AuthCookie.Session);
    const session = token ? await this.sessions.resolve(token) : null;
    if (!session) {
      throw new AppError(
        ErrorCode.AuthUnauthenticated,
        HttpStatus.UNAUTHORIZED,
        UNAUTHENTICATED_DETAIL,
      );
    }
    request.authSession = session;
    return true;
  }
}

/** SessionGuard가 붙인 세션 */
export const CurrentSession = createParamDecorator(
  (_data: unknown, context: ExecutionContext): ActiveSession => {
    const request = context.switchToHttp().getRequest<AuthedRequest>();
    if (!request.authSession) {
      throw new AppError(
        ErrorCode.AuthUnauthenticated,
        HttpStatus.UNAUTHORIZED,
        UNAUTHENTICATED_DETAIL,
      );
    }
    return request.authSession;
  },
);
