import { describe, expect, it } from 'vitest';
import {
  isAllowedMcpHost,
  isAllowedMcpOrigin,
} from '@/mcp/auth/mcp-origin.guard.ts';

describe('McpOriginGuard helpers', () => {
  const appOrigin = 'https://atlas.example.com';

  it('APP_ORIGIN 호스트와 로컬 호스트를 허용하고 외부 호스트는 거절한다', () => {
    expect(isAllowedMcpHost('atlas.example.com', appOrigin)).toBe(true);
    expect(isAllowedMcpHost('localhost:3000', appOrigin)).toBe(true);
    expect(isAllowedMcpHost('127.0.0.1:3000', appOrigin)).toBe(true);
    expect(isAllowedMcpHost('evil.example.com', appOrigin)).toBe(false);
    expect(isAllowedMcpHost(undefined, appOrigin)).toBe(false);
  });

  it('Origin 없음(비브라우저 CLI)과 APP_ORIGIN 동일 출처만 허용한다', () => {
    expect(isAllowedMcpOrigin(undefined, appOrigin)).toBe(true);
    expect(isAllowedMcpOrigin('https://atlas.example.com', appOrigin)).toBe(
      true,
    );
    expect(isAllowedMcpOrigin('https://evil.example.com', appOrigin)).toBe(
      false,
    );
    expect(isAllowedMcpOrigin('not-a-url', appOrigin)).toBe(false);
  });
});
