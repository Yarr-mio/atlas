import { AgentScope, type ProjectParam } from '@polaris/schema';
import type { z } from 'zod';
import type { McpPrincipal } from '@/mcp/core/mcp-principal.ts';
import type { McpToolFailure, McpToolResult } from '@/mcp/core/mcp-tool.ts';
import type { McpToolGuard } from '@/mcp/core/mcp-tool-guard.ts';

type ToolResult = McpToolResult<unknown>;

export interface QaToolCall<T extends { projectKey: string }> {
  schema: z.ZodType<T>;
  args: unknown;
  run: (input: T, params: ProjectParam) => Promise<ToolResult>;
}

async function runInProject<T extends { projectKey: string }>(
  guard: McpToolGuard,
  principal: McpPrincipal,
  denied: McpToolFailure | null,
  { schema, args, run }: QaToolCall<T>,
): Promise<ToolResult> {
  if (denied) {
    return denied;
  }
  return guard.run(async () => {
    const input = schema.parse(args);
    const resolved = await guard.resolveProject(principal, input.projectKey);
    return resolved.ok
      ? run(input, {
          ws: principal.actor.slug,
          projectKey: resolved.project.key,
        })
      : resolved;
  });
}

/** 읽기 스코프와 프로젝트 제한을 확인한 뒤 실행하는 QA 조회 */
export async function readQa<T extends { projectKey: string }>(
  guard: McpToolGuard,
  principal: McpPrincipal,
  call: QaToolCall<T>,
): Promise<ToolResult> {
  const denied = await guard.checkRead(principal);
  return runInProject(guard, principal, denied, call);
}

/** QA 쓰기 스코프와 프로젝트 제한을 확인한 뒤 실행하는 QA 쓰기 */
export async function writeQa<T extends { projectKey: string }>(
  guard: McpToolGuard,
  principal: McpPrincipal,
  call: QaToolCall<T>,
): Promise<ToolResult> {
  const denied = await guard.checkWrite(principal, AgentScope.enum['qa:write']);
  return runInProject(guard, principal, denied, call);
}
