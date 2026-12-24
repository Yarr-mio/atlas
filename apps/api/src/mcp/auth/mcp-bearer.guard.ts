import type { NodeIncomingMessageLike } from '@modelcontextprotocol/node';
import {
  type CanActivate,
  type ExecutionContext,
  HttpStatus,
  Inject,
  Injectable,
} from '@nestjs/common';
import { ErrorCode, OAUTH_PROTECTED_RESOURCE_PATH } from '@polaris/schema';
import { ENV } from '@/common/env/env.module.ts';
import type { Env } from '@/common/env/env.ts';
import { AppError } from '@/common/errors/app-error.ts';
import type { McpPrincipal } from '@/mcp/core/mcp-principal.ts';
import { AgentGrantService } from '@/modules/agent-grant/agent-grant.service.ts';

const BEARER_PREFIX = /^Bearer\s+(.+)$/i;

export interface McpRequest extends NodeIncomingMessageLike {
  body?: unknown;
  mcpPrincipal?: McpPrincipal;
}

interface ChallengeResponse {
  setHeader(name: string, value: string): unknown;
}

function extractBearer(header: string | string[] | undefined): string | null {
  const value = Array.isArray(header) ? header[0] : header;
  if (!value) {
    return null;
  }
  const match = BEARER_PREFIX.exec(value.trim());
  const token = match?.[1]?.trim();
  return token && token.length > 0 ? token : null;
}

/** `/mcp` 전용 Bearer 인증 가드. 브라우저 세션 쿠키는 무시한다 */
@Injectable()
export class McpBearerGuard implements CanActivate {
  private readonly grants: AgentGrantService;
  private readonly appOrigin: string;

  constructor(
    @Inject(AgentGrantService) grants: AgentGrantService,
    @Inject(ENV) env: Pick<Env, 'APP_ORIGIN'>,
  ) {
    this.grants = grants;
    this.appOrigin = env.APP_ORIGIN.replace(/\/$/, '');
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<McpRequest>();
    const res = context.switchToHttp().getResponse<ChallengeResponse>();
    const token = extractBearer(req.headers['authorization']);
    if (!token) {
      this.setChallenge(res);
      throw new AppError(
        ErrorCode.AgentTokenInvalid,
        HttpStatus.UNAUTHORIZED,
        'Bearer 토큰이 필요합니다.',
      );
    }

    try {
      const principal = await this.grants.authenticateBearer(token);
      req.mcpPrincipal = principal;
      req.auth = {
        token,
        clientId: principal.clientName ?? principal.grantType,
        scopes: [...principal.scopes],
        extra: { principal },
      };
      return true;
    } catch (error) {
      this.setChallenge(res);
      throw error;
    }
  }

  private setChallenge(res: ChallengeResponse): void {
    const resourceMetadata = `${this.appOrigin}${OAUTH_PROTECTED_RESOURCE_PATH}`;
    res.setHeader(
      'WWW-Authenticate',
      `Bearer resource_metadata="${resourceMetadata}"`,
    );
  }
}
