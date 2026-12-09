import { McpServer } from '@modelcontextprotocol/server';
import { z } from 'zod';

export const WHOAMI_TOOL = 'whoami';

export function createPolarisMcpServer(): McpServer {
  const server = new McpServer({ name: 'polaris-spike', version: '0.0.0' });
  server.registerTool(
    WHOAMI_TOOL,
    {
      description: '토큰에서 꺼낸 actor를 돌려준다',
      inputSchema: z.object({ echo: z.string() }),
    },
    async ({ echo }, ctx) => {
      const actor = ctx.http?.authInfo?.extra ?? null;
      const output = { echo, actor, clientId: ctx.http?.authInfo?.clientId ?? null };
      return { content: [{ type: 'text', text: JSON.stringify(output) }] };
    },
  );
  return server;
}
