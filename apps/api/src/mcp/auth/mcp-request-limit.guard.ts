import {
  type CanActivate,
  type ExecutionContext,
  HttpStatus,
  Inject,
  Injectable,
} from '@nestjs/common';
import { ErrorCode } from '@polaris/schema';
import { AppError } from '@/common/errors/app-error.ts';
import type { McpRequest } from '@/mcp/auth/mcp-bearer.guard.ts';
import {
  MCP_BATCH_MAX,
  McpRateRules,
  RATE_LIMITER,
  type RateLimiter,
} from '@/mcp/core/rate-limiter.ts';

const MS_PER_SECOND = 1000;
const RETRY_AFTER_HEADER = 'Retry-After';

interface HeaderResponse {
  setHeader(name: string, value: string): unknown;
}

const messageCount = (body: unknown): number =>
  Array.isArray(body) ? Math.max(body.length, 1) : 1;

/**
 * 도구 호출이 아닌 요청(initialize · tools/list · ping)까지 세는 `/mcp` 한도. McpBearerGuard 뒤에 둔다.
 * 묶음은 든 메시지 수만큼 세고, 토큰을 새로 받아도 이어지도록 사용자마다 센다
 */
@Injectable()
export class McpRequestLimitGuard implements CanActivate {
  private readonly rateLimiter: RateLimiter;

  constructor(@Inject(RATE_LIMITER) rateLimiter: RateLimiter) {
    this.rateLimiter = rateLimiter;
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const http = context.switchToHttp();
    const { body, mcpPrincipal } = http.getRequest<McpRequest>();
    if (!mcpPrincipal) {
      return false;
    }
    const count = messageCount(body);
    if (count > MCP_BATCH_MAX) {
      throw new AppError(
        ErrorCode.RequestInvalid,
        HttpStatus.BAD_REQUEST,
        `한 번에 ${MCP_BATCH_MAX}개까지 묶어 보낼 수 있습니다.`,
      );
    }
    const limit = await this.rateLimiter.consume(
      `request:${mcpPrincipal.actor.userId}`,
      McpRateRules.userRequest,
      count,
    );
    if (!limit.allowed) {
      const retryAfter = Math.ceil(limit.retryAfterMs / MS_PER_SECOND);
      http
        .getResponse<HeaderResponse>()
        .setHeader(RETRY_AFTER_HEADER, String(retryAfter));
      throw new AppError(
        ErrorCode.AgentRateLimited,
        HttpStatus.TOO_MANY_REQUESTS,
        `요청 한도를 초과했습니다. ${retryAfter}초 후 다시 시도하세요.`,
        { retryAfter },
      );
    }
    return true;
  }
}
