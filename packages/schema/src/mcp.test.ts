import { describe, expect, it } from 'vitest';
import {
  AGENT_GRANT_DEFAULT_EXPIRY_DAYS,
  AGENT_GRANT_MAX_EXPIRY_DAYS,
  AgentScope,
  CreateAgentGrantInput,
  MyAgentGrantSummary,
  OAuthClientKind,
  OAuthConsentDecisionInput,
  PlanningWritePolicy,
} from './mcp.ts';

describe('CreateAgentGrantInput', () => {
  it('기본 만료일과 빈 projectIds를 채운다', () => {
    const parsed = CreateAgentGrantInput.parse({
      name: '  Claude Code  ',
      scopes: ['read', 'write'],
    });
    expect(parsed.name).toBe('Claude Code');
    expect(parsed.scopes).toEqual(['read', 'write']);
    expect(parsed.projectIds).toEqual([]);
    expect(parsed.expiresInDays).toBe(AGENT_GRANT_DEFAULT_EXPIRY_DAYS);
  });

  it('빈 스코프 · 중복 스코프 · 만료 범위 초과를 거절한다', () => {
    expect(
      CreateAgentGrantInput.safeParse({ name: 'a', scopes: [] }).success,
    ).toBe(false);
    expect(
      CreateAgentGrantInput.safeParse({ name: 'a', scopes: ['read', 'read'] })
        .success,
    ).toBe(false);
    expect(
      CreateAgentGrantInput.safeParse({
        name: 'a',
        scopes: ['read'],
        expiresInDays: AGENT_GRANT_MAX_EXPIRY_DAYS + 1,
      }).success,
    ).toBe(false);
    expect(
      CreateAgentGrantInput.safeParse({
        name: 'a',
        scopes: ['read'],
        expiresInDays: 0,
      }).success,
    ).toBe(false);
  });

  it('스코프 6종과 기획 쓰기 정책 4단계를 정의한다', () => {
    expect(AgentScope.options).toEqual([
      'read',
      'propose',
      'write',
      'comment',
      'issue:write',
      'qa:write',
    ]);
    expect(PlanningWritePolicy.options).toEqual([
      'propose_all',
      'propose_edits',
      'propose_creates',
      'direct_all',
    ]);
    expect(OAuthClientKind.options).toEqual(['cimd', 'dcr', 'static']);
  });
});

describe('OAuth 2.1 동의 · 개인 grant 스키마', () => {
  const challenge = 'a'.repeat(43);

  it('거부는 팀과 스코프 없이 통과하고 허용은 팀·스코프가 필수다', () => {
    expect(
      OAuthConsentDecisionInput.safeParse({
        decision: 'deny',
        clientId: 'https://client.example.com/oauth.json',
        redirectUri: 'http://127.0.0.1:4321/cb',
        codeChallenge: challenge,
        resource: 'http://localhost:3000/mcp',
      }).success,
    ).toBe(true);

    expect(
      OAuthConsentDecisionInput.safeParse({
        decision: 'approve',
        clientId: 'https://client.example.com/oauth.json',
        redirectUri: 'http://127.0.0.1:4321/cb',
        codeChallenge: challenge,
        resource: 'http://localhost:3000/mcp',
      }).success,
    ).toBe(false);

    expect(
      OAuthConsentDecisionInput.safeParse({
        decision: 'approve',
        clientId: 'https://client.example.com/oauth.json',
        redirectUri: 'http://127.0.0.1:4321/cb',
        codeChallenge: challenge,
        resource: 'http://localhost:3000/mcp',
        workspaceSlug: 'polaris',
        scopes: ['read', 'qa:write'],
      }).success,
    ).toBe(true);
  });

  it('개인 grant 요약은 팀 정보와 프로젝트 참조 목록을 포함한다', () => {
    const parsed = MyAgentGrantSummary.parse({
      id: '0193a000-0000-7000-8000-000000000001',
      grantType: 'oauth',
      name: 'Claude Code',
      clientName: 'Claude Code',
      scopes: ['read', 'write'],
      projectIds: ['0193a000-0000-7000-8000-000000000010'],
      expiresAt: '2027-01-01T00:00:00.000Z',
      lastUsedAt: null,
      createdAt: '2026-12-23T00:00:00.000Z',
      workspace: {
        id: '0193a000-0000-7000-8000-000000000020',
        slug: 'polaris',
        name: 'Polaris',
      },
      projects: [
        {
          id: '0193a000-0000-7000-8000-000000000010',
          key: 'ATLAS',
          name: 'Atlas',
        },
      ],
    });
    expect(parsed.workspace.slug).toBe('polaris');
    expect(parsed.projects[0]?.key).toBe('ATLAS');
  });
});
