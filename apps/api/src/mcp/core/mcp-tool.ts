import type { z } from 'zod';
import type { McpPrincipal } from '@/mcp/core/mcp-principal.ts';

export type McpToolFailure = {
  ok: false;
  code: string;
  message: string;
  details?: Record<string, unknown>;
};

export type McpToolResult<T> = { ok: true; data: T } | McpToolFailure;

export interface McpToolDefinition {
  readonly name: string;
  readonly title: string;
  readonly description: string;
  readonly inputSchema?: z.ZodObject;
  readonly readOnly: boolean;
  execute(
    principal: McpPrincipal,
    args: unknown,
  ): Promise<McpToolResult<unknown>>;
}

export interface McpToolGroup {
  definitions(): readonly McpToolDefinition[];
}

export const MCP_TOOL_GROUPS = Symbol('MCP_TOOL_GROUPS');
