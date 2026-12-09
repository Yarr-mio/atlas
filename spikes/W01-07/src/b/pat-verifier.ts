import type { AuthInfo, OAuthTokenVerifier } from '@modelcontextprotocol/server';
import { OAuthError, OAuthErrorCode } from '@modelcontextprotocol/server';

const ONE_HOUR_SECONDS = 3600;

// 1단계 PAT 흉내: 토큰 → agent_grant(사용자 · 워크스페이스 · 범위)
const GRANTS: Record<string, { userId: string; workspaceId: string; name: string }> = {
  'pat_valid': { userId: 'user-1', workspaceId: 'ws-a', name: 'Claude Code (PAT)' },
};

export const patVerifier: OAuthTokenVerifier = {
  async verifyAccessToken(token: string): Promise<AuthInfo> {
    const grant = GRANTS[token];
    if (!grant) throw new OAuthError(OAuthErrorCode.InvalidToken, 'unknown token');
    return {
      token,
      clientId: grant.name,
      scopes: ['mcp'],
      expiresAt: Math.floor(Date.now() / 1000) + ONE_HOUR_SECONDS,
      extra: { userId: grant.userId, workspaceId: grant.workspaceId },
    };
  },
};
