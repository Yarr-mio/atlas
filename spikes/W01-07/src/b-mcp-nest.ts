import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client';
import { Client as LegacyClient } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport as LegacyTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { McpModule } from './b/mcp.controller.ts';
import { WHOAMI_TOOL } from './b/server-factory.ts';

const PORT = 55433;
const MCP_URL = new URL(`http://localhost:${PORT}/mcp`);
const VALID = 'pat_valid';

function bearer(token: string): RequestInit {
  return { headers: { Authorization: `Bearer ${token}` } };
}

function firstText(result: unknown): string {
  const content = (result as { content?: { type: string; text?: string }[] }).content ?? [];
  return content.find((c) => c.type === 'text')?.text ?? JSON.stringify(result);
}

async function report(name: string, run: () => Promise<string>): Promise<void> {
  try {
    console.log(`OK   ${name}\n     ${await run()}`);
  } catch (error) {
    console.log(`ERR  ${name}\n     ${error instanceof Error ? error.message : String(error)}`);
  }
}

async function main(): Promise<void> {
  const app = await NestFactory.create(McpModule, { logger: ['error', 'warn'] });
  await app.listen(PORT);

  await report('1. 토큰 없이 POST /mcp → 401 + WWW-Authenticate', async () => {
    const res = await fetch(MCP_URL, {
      method: 'POST',
      headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list' }),
    });
    return `${res.status} ${res.headers.get('www-authenticate')}`;
  });

  await report('2. 잘못된 토큰 → 401', async () => {
    const res = await fetch(MCP_URL, { method: 'POST', ...bearer('nope') });
    return `${res.status} ${await res.text()}`;
  });

  for (const mode of ['legacy', 'auto', { pin: '2026-07-28' }] as const) {
    await report(`3. v2 클라이언트 versionNegotiation=${JSON.stringify(mode)} + Bearer → tools/list · tools/call`, async () => {
      const client = new Client({ name: 'spike-modern', version: '0.0.0' }, { versionNegotiation: { mode } });
      await client.connect(new StreamableHTTPClientTransport(MCP_URL, { requestInit: bearer(VALID) }));
      const tools = await client.listTools();
      const result = await client.callTool({ name: WHOAMI_TOOL, arguments: { echo: 'hi' } });
      const version = client.getNegotiatedProtocolVersion?.() ?? '?';
      await client.close();
      return `protocol=${version} tools=${tools.tools.map((t) => t.name).join(',')} result=${firstText(result)}`;
    });
  }

  await report('4. v1 클라이언트(1.32.2, 2025-11-25) + Bearer → 상태 없는 legacy 경로', async () => {
    const client = new LegacyClient({ name: 'spike-legacy', version: '0.0.0' });
    await client.connect(new LegacyTransport(MCP_URL, { requestInit: bearer(VALID) }));
    const result = await client.callTool({ name: WHOAMI_TOOL, arguments: { echo: 'old' } });
    const version = client.getServerVersion()?.name ?? '?';
    await client.close();
    return `server=${version} result=${firstText(result)}`;
  });

  await report('5. 입력 검증 실패(echo 숫자)', async () => {
    const client = new Client({ name: 'spike-modern', version: '0.0.0' }, { versionNegotiation: { mode: 'auto' } });
    await client.connect(new StreamableHTTPClientTransport(MCP_URL, { requestInit: bearer(VALID) }));
    const result = await client.callTool({ name: WHOAMI_TOOL, arguments: { echo: 1 } });
    await client.close();
    return firstText(result);
  });

  await app.close();
}

await main();
