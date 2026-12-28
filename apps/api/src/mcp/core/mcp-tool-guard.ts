import { Inject, Injectable, Logger } from '@nestjs/common';
import { AgentScope, ErrorCode, type Project } from '@polaris/schema';
import { ZodError } from 'zod';
import { AppError } from '@/common/errors/app-error.ts';
import {
  canAccessProject,
  hasScope,
  type McpPrincipal,
} from '@/mcp/core/mcp-principal.ts';
import type { McpToolFailure, McpToolResult } from '@/mcp/core/mcp-tool.ts';
import {
  McpRateRules,
  RATE_LIMITER,
  type RateLimiter,
} from '@/mcp/core/rate-limiter.ts';
import { ProjectService } from '@/modules/project/project.service.ts';

const MS_PER_SECOND = 1000;

function hasDetails(extensions: object): boolean {
  return Object.keys(extensions).length > 0;
}

const INTERNAL_ERROR_MESSAGE = '요청을 처리하는 중 서버 오류가 발생했습니다.';

function formatError(error: unknown, logger: Logger): McpToolFailure {
  if (error instanceof AppError) {
    return {
      ok: false,
      code: error.code,
      message: error.message,
      ...(hasDetails(error.extensions)
        ? { details: { ...error.extensions } }
        : {}),
    };
  }
  if (error instanceof ZodError) {
    return {
      ok: false,
      code: 'agent.invalid_input',
      message: '입력값이 올바르지 않습니다.',
      details: {
        issues: error.issues.map((issue) => ({
          path: issue.path.join('.'),
          message: issue.message,
        })),
      },
    };
  }
  logger.error(
    error instanceof Error ? (error.stack ?? error.message) : String(error),
  );
  return {
    ok: false,
    code: ErrorCode.ServerInternal,
    message: INTERNAL_ERROR_MESSAGE,
  };
}

/** MCP 도구 공통 검사: 스코프 · 속도 제한 · 프로젝트 범위 교집합 · 에러 변환 */
@Injectable()
export class McpToolGuard {
  private readonly logger = new Logger(McpToolGuard.name);
  private readonly rateLimiter: RateLimiter;
  private readonly projects: ProjectService;

  constructor(
    @Inject(RATE_LIMITER) rateLimiter: RateLimiter,
    @Inject(ProjectService) projects: ProjectService,
  ) {
    this.rateLimiter = rateLimiter;
    this.projects = projects;
  }

  async checkRead(principal: McpPrincipal): Promise<McpToolFailure | null> {
    if (!hasScope(principal, AgentScope.enum.read)) {
      return {
        ok: false,
        code: 'agent.scope_insufficient',
        message: 'read 스코프가 필요합니다.',
      };
    }
    const limit = await this.rateLimiter.consume(
      `read:${principal.connectionId}`,
      McpRateRules.tokenRead,
    );
    return this.limitFailure(limit);
  }

  async checkWrite(
    principal: McpPrincipal,
    scope: AgentScope,
  ): Promise<McpToolFailure | null> {
    return this.checkWriteAny(principal, [scope]);
  }

  async checkWriteAny(
    principal: McpPrincipal,
    scopes: readonly AgentScope[],
  ): Promise<McpToolFailure | null> {
    if (!scopes.some((scope) => hasScope(principal, scope))) {
      return {
        ok: false,
        code: 'agent.scope_insufficient',
        message: `${scopes.join(' 또는 ')} 스코프가 필요합니다.`,
      };
    }
    const tokenLimit = await this.rateLimiter.consume(
      `write:${principal.connectionId}`,
      McpRateRules.tokenWrite,
    );
    const tokenFailure = this.limitFailure(tokenLimit);
    if (tokenFailure) {
      return tokenFailure;
    }
    const wsLimit = await this.rateLimiter.consume(
      `ws_write:${principal.actor.workspaceId}`,
      McpRateRules.workspaceWrite,
    );
    return this.limitFailure(wsLimit);
  }

  async resolveProject(
    principal: McpPrincipal,
    projectKey: string,
  ): Promise<{ ok: true; project: Project } | McpToolFailure> {
    const project = await this.projects.get(
      principal.actor.userId,
      principal.actor.slug,
      projectKey,
    );
    if (!canAccessProject(principal, project.id)) {
      return {
        ok: false,
        code: 'agent.project_forbidden',
        message: '이 토큰은 해당 프로젝트에 접근할 수 없습니다.',
      };
    }
    return { ok: true, project };
  }

  async allowedProjectKeys(principal: McpPrincipal): Promise<Set<string>> {
    const all = await this.projects.list(
      principal.actor.userId,
      principal.actor.slug,
    );
    return new Set(
      all
        .filter((project) => canAccessProject(principal, project.id))
        .map((project) => project.key),
    );
  }

  async run<T>(fn: () => Promise<McpToolResult<T>>): Promise<McpToolResult<T>> {
    try {
      return await fn();
    } catch (error) {
      return formatError(error, this.logger);
    }
  }

  private limitFailure(limit: {
    allowed: boolean;
    retryAfterMs: number;
  }): McpToolFailure | null {
    if (limit.allowed) {
      return null;
    }
    const retrySeconds = Math.ceil(limit.retryAfterMs / MS_PER_SECOND);
    return {
      ok: false,
      code: 'agent.rate_limited',
      message: `요청 한도를 초과했습니다. ${retrySeconds}초 후 다시 시도하세요.`,
    };
  }
}
