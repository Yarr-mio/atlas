import {
  type CanActivate,
  type ExecutionContext,
  HttpStatus,
  Inject,
  Injectable,
} from '@nestjs/common';
import { ErrorCode } from '@polaris/schema';
import { ENV } from '@/common/env/env.module.ts';
import type { Env } from '@/common/env/env.ts';
import { AppError } from '@/common/errors/app-error.ts';
import type { HttpRequest } from '@/common/http/http-types.ts';

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]']);

function parseHostname(hostHeader: string | undefined): string | null {
  if (!hostHeader) {
    return null;
  }
  try {
    return new URL(`http://${hostHeader}`).hostname.toLowerCase();
  } catch {
    return null;
  }
}

export function isAllowedMcpHost(
  hostHeader: string | undefined,
  appOrigin: string,
): boolean {
  const host = parseHostname(hostHeader);
  if (host === null) {
    return false;
  }
  const appHost = new URL(appOrigin).hostname.toLowerCase();
  return host === appHost || LOCAL_HOSTS.has(host);
}

export function isAllowedMcpOrigin(
  originHeader: string | undefined,
  appOrigin: string,
): boolean {
  // 비브라우저 MCP 클라이언트는 Origin 헤더를 보내지 않는다
  if (originHeader === undefined || originHeader === '') {
    return true;
  }
  try {
    return new URL(originHeader).origin === new URL(appOrigin).origin;
  } catch {
    return false;
  }
}

/** DNS 리바인딩 및 교차 출처 브라우저 요청 차단 */
@Injectable()
export class McpOriginGuard implements CanActivate {
  private readonly appOrigin: string;

  constructor(@Inject(ENV) env: Pick<Env, 'APP_ORIGIN'>) {
    this.appOrigin = env.APP_ORIGIN;
  }

  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<HttpRequest>();
    const hostHeader = Array.isArray(req.headers['host'])
      ? req.headers['host'][0]
      : req.headers['host'];
    if (!isAllowedMcpHost(hostHeader, this.appOrigin)) {
      throw new AppError(
        ErrorCode.AuthForbidden,
        HttpStatus.FORBIDDEN,
        '허용되지 않은 Host입니다.',
      );
    }
    const originHeader = Array.isArray(req.headers['origin'])
      ? req.headers['origin'][0]
      : req.headers['origin'];
    if (!isAllowedMcpOrigin(originHeader, this.appOrigin)) {
      throw new AppError(
        ErrorCode.AuthForbidden,
        HttpStatus.FORBIDDEN,
        '허용되지 않은 Origin입니다.',
      );
    }
    return true;
  }
}
