import { describe, expect, it } from 'vitest';
import {
  AGENT_GRANT_DEFAULT_EXPIRY_DAYS,
  AGENT_GRANT_MAX_EXPIRY_DAYS,
  AgentScope,
  CreateAgentGrantInput,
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
  });
});
