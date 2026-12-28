import { describe, expect, it } from 'vitest';
import {
  createsGoDirect,
  editsGoDirect,
  effectivePlanningWritePolicy,
  readProjectSettings,
} from '@/modules/project/project-settings.ts';

describe('readProjectSettings', () => {
  it('빈 설정은 propose_edits · agentDirectEdit false', () => {
    expect(readProjectSettings({})).toEqual({
      agentPlanningWritePolicy: 'propose_edits',
      agentDirectEdit: false,
      issueAutoTransition: true,
    });
  });

  it('기존 agentDirectEdit 값을 4단 정책으로 매핑한다', () => {
    expect(readProjectSettings({ agentDirectEdit: true })).toEqual({
      agentPlanningWritePolicy: 'direct_all',
      agentDirectEdit: true,
      issueAutoTransition: true,
    });
    expect(readProjectSettings({ agentDirectEdit: false })).toEqual({
      agentPlanningWritePolicy: 'propose_edits',
      agentDirectEdit: false,
      issueAutoTransition: true,
    });
  });

  it('agentPlanningWritePolicy가 있으면 우선한다', () => {
    expect(
      readProjectSettings({
        agentDirectEdit: true,
        agentPlanningWritePolicy: 'propose_all',
      }),
    ).toEqual({
      agentPlanningWritePolicy: 'propose_all',
      agentDirectEdit: false,
      issueAutoTransition: true,
    });
    expect(
      readProjectSettings({ agentPlanningWritePolicy: 'direct_all' }),
    ).toEqual({
      agentPlanningWritePolicy: 'direct_all',
      agentDirectEdit: true,
      issueAutoTransition: true,
    });
    expect(
      readProjectSettings({ agentPlanningWritePolicy: 'propose_creates' }),
    ).toEqual({
      agentPlanningWritePolicy: 'propose_creates',
      agentDirectEdit: true,
      issueAutoTransition: true,
    });
  });

  it('issueAutoTransition은 끈 값만 false로 읽는다', () => {
    expect(
      readProjectSettings({ issueAutoTransition: false }).issueAutoTransition,
    ).toBe(false);
    expect(
      readProjectSettings({ issueAutoTransition: 'no' }).issueAutoTransition,
    ).toBe(true);
  });

  it('형식이 다른 값은 기본값으로 읽는다', () => {
    expect(
      readProjectSettings({
        agentDirectEdit: 'yes',
        agentPlanningWritePolicy: 'invalid',
      }),
    ).toEqual({
      agentPlanningWritePolicy: 'propose_edits',
      agentDirectEdit: false,
      issueAutoTransition: true,
    });
    expect(readProjectSettings(null)).toEqual({
      agentPlanningWritePolicy: 'propose_edits',
      agentDirectEdit: false,
      issueAutoTransition: true,
    });
  });
});

describe('effectivePlanningWritePolicy', () => {
  it('write 스코프가 없으면 항상 propose_all로 잠긴다', () => {
    expect(
      effectivePlanningWritePolicy('direct_all', new Set(['read', 'propose'])),
    ).toBe('propose_all');
    expect(
      effectivePlanningWritePolicy('propose_edits', new Set(['read'])),
    ).toBe('propose_all');
    expect(
      effectivePlanningWritePolicy(
        'propose_creates',
        new Set(['read', 'propose']),
      ),
    ).toBe('propose_all');
  });

  it('write 스코프가 있으면 프로젝트 정책을 따른다', () => {
    expect(
      effectivePlanningWritePolicy('direct_all', new Set(['read', 'write'])),
    ).toBe('direct_all');
    expect(
      effectivePlanningWritePolicy(
        'propose_creates',
        new Set(['read', 'write']),
      ),
    ).toBe('propose_creates');
    expect(
      effectivePlanningWritePolicy('propose_edits', new Set(['read', 'write'])),
    ).toBe('propose_edits');
    expect(
      effectivePlanningWritePolicy('propose_all', new Set(['read', 'write'])),
    ).toBe('propose_all');
  });
});

describe('정책별 바로 반영 범위', () => {
  it.each([
    ['propose_all', false, false],
    ['propose_edits', true, false],
    ['propose_creates', false, true],
    ['direct_all', true, true],
  ] as const)('%s: 추가 %s · 수정 %s', (policy, creates, edits) => {
    expect(createsGoDirect(policy)).toBe(creates);
    expect(editsGoDirect(policy)).toBe(edits);
  });
});
