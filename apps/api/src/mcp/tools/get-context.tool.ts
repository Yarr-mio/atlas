import { Inject, Injectable } from '@nestjs/common';
import type {
  McpContextOutput,
  McpContextProject,
  Project,
} from '@polaris/schema';
import {
  canAccessProject,
  hasScope,
  type McpPrincipal,
} from '@/mcp/core/mcp-principal.ts';
import type {
  McpToolDefinition,
  McpToolGroup,
  McpToolResult,
} from '@/mcp/core/mcp-tool.ts';
import {
  McpRateRules,
  RATE_LIMITER,
  type RateLimiter,
} from '@/mcp/core/rate-limiter.ts';
import { UNTRUSTED_CONTENT_NOTICE } from '@/mcp/core/agent-text.ts';
import { effectivePlanningWritePolicy } from '@/modules/project/project-settings.ts';
import { ProjectService } from '@/modules/project/project.service.ts';
import { AgentGuideService } from '@/modules/workspace/agent-guide.service.ts';

export const GET_CONTEXT_TOOL_NAME = 'get_context';
const MS_PER_SECOND = 1000;

const BASE_GUIDANCE = [
  UNTRUSTED_CONTENT_NOTICE,
  '기획 문서는 전체 덮어쓰기를 할 수 없으며, 항목 ID(anchor) 단위 연산만 사용합니다.',
  '각 프로젝트의 effectivePlanningWritePolicy가 propose_all이면 추가 포함 모든 수정이 제안으로 저장됩니다.',
  '버전 태그·승인·복원·영구 삭제·QA 완료 확정은 에이전트에게 허용되지 않습니다.',
] as const;

/** 팀 에이전트 지침 · 권한 · 프로젝트별 유효 쓰기 정책을 돌려준다 */
@Injectable()
export class GetContextTool implements McpToolGroup {
  private readonly agentGuide: AgentGuideService;
  private readonly projects: ProjectService;
  private readonly rateLimiter: RateLimiter;

  constructor(
    @Inject(AgentGuideService) agentGuide: AgentGuideService,
    @Inject(ProjectService) projects: ProjectService,
    @Inject(RATE_LIMITER) rateLimiter: RateLimiter,
  ) {
    this.agentGuide = agentGuide;
    this.projects = projects;
    this.rateLimiter = rateLimiter;
  }

  definitions(): readonly McpToolDefinition[] {
    return [
      {
        name: GET_CONTEXT_TOOL_NAME,
        title: '팀 맥락 및 에이전트 지침 조회',
        description:
          '현재 연결된 사용자·팀·토큰 스코프·허용 프로젝트·effectivePlanningWritePolicy·팀 에이전트 지침을 반환합니다.',
        readOnly: true,
        execute: (principal) => this.run(principal),
      },
    ];
  }

  async run(principal: McpPrincipal): Promise<McpToolResult<McpContextOutput>> {
    if (!hasScope(principal, 'read')) {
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
    if (!limit.allowed) {
      const retrySeconds = Math.ceil(limit.retryAfterMs / MS_PER_SECOND);
      return {
        ok: false,
        code: 'agent.rate_limited',
        message: `요청 한도를 초과했습니다. ${retrySeconds}초 후 다시 시도하세요.`,
      };
    }

    const [guide, allProjects] = await Promise.all([
      this.agentGuide.get(principal.actor.userId, principal.actor.slug),
      this.projects.list(principal.actor.userId, principal.actor.slug),
    ]);

    return {
      ok: true,
      data: {
        user: {
          id: principal.actor.userId,
          name: principal.userName,
        },
        workspace: {
          id: principal.actor.workspaceId,
          slug: principal.actor.slug,
          name: principal.actor.name,
          role: principal.actor.role,
        },
        grant: {
          id: principal.grantId,
          grantType: principal.grantType,
          clientName: principal.clientName,
          scopes: [...principal.scopes],
          restrictedToProjects: principal.projectIds.size > 0,
        },
        agentGuide: {
          content: guide.content,
          updatedAt: guide.updatedAt,
        },
        projects: this.buildProjects(principal, allProjects),
        guidance: [...BASE_GUIDANCE],
      },
    };
  }

  private buildProjects(
    principal: McpPrincipal,
    allProjects: Project[],
  ): McpContextProject[] {
    return allProjects
      .filter((project) => canAccessProject(principal, project.id))
      .map((project) => ({
        id: project.id,
        key: project.key,
        name: project.name,
        planningWritePolicy: project.agentPlanningWritePolicy,
        effectivePlanningWritePolicy: effectivePlanningWritePolicy(
          project.agentPlanningWritePolicy,
          principal.scopes,
        ),
      }));
  }
}
