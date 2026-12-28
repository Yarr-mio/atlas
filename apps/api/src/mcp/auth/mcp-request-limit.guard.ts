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

const POST = 'POST';

const messageCount = (body: unknown): number =>
  Array.isArray(body) ? Math.max(body.length, 1) : 1;

const invalidRequest = (message: string): AppError =>
  new AppError(ErrorCode.RequestInvalid, HttpStatus.BAD_REQUEST, message);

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
    const { body, method, mcpPrincipal } = http.getRequest<McpRequest>();
    if (!mcpPrincipal) {
      return false;
    }
    // 본문이 비어 있으면 MCP SDK가 원문을 직접 읽는다. 세지 못한 요청이므로 넘기지 않는다
    if (method === POST && body === undefined) {
      throw invalidRequest(
        '본문을 읽지 못했습니다. Content-Type: application/json으로 보내세요.',
      );
    }
    const count = messageCount(body);
    const limit = await this.rateLimiter.consume(
      `request:${mcpPrincipal.actor.userId}`,
      McpRateRules.userRequest,
      Math.min(count, MCP_BATCH_MAX),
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
    if (count > MCP_BATCH_MAX) {
      throw invalidRequest(
        `한 번에 ${MCP_BATCH_MAX}개까지 묶어 보낼 수 있습니다.`,
      );
    }
    return true;
  }
}
