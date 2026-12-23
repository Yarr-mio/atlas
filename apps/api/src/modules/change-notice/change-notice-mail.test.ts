import { describe, expect, it } from 'vitest';
import {
  planChangeMail,
  scheduleImpactMail,
  versionsUrl,
} from '@/modules/change-notice/change-notice-mail.ts';
import type { PlanChangeTarget } from '@/modules/change-notice/plan-change-target.ts';

const URL = 'https://atlas.test/w/team/p/ATLAS/planning/prd?versions=true';

function target(extra: Partial<PlanChangeTarget> = {}): PlanChangeTarget {
  return {
    type: 'plan_change',
    projectKey: 'ATLAS',
    documentId: 'doc',
    documentKind: 'prd',
    event: 'tag',
    fromLabel: '1.0.0',
    label: '1.1.0',
    versionId: 'version',
    changeSummary: '중복 저장을 막음',
    changeReason: '문의가 많음',
    restoreReason: null,
    approved: false,
    items: [
      {
        itemKey: 'a',
        code: 'FR-01',
        label: '저장',
        kind: 'requirement',
        contracts: [
          {
            documentId: 'api',
            devDocId: 'api-doc',
            itemKey: 'saves',
            kind: 'endpoint',
            label: 'POST /saves',
          },
        ],
      },
      { itemKey: 'b', code: null, label: '', kind: 'screen', contracts: [] },
    ],
    response: {
      acknowledgedAt: null,
      appliedAt: null,
      scheduleImpactNote: null,
    },
    ...extra,
  };
}

const mail = (extra?: Partial<PlanChangeTarget>) =>
  planChangeMail({ target: target(extra), actorName: '민석', url: URL });

describe('기획 변경 메일 (CD-22)', () => {
  it('태그: 변경 노트 · 비교 링크 · 항목 · 승인 상태를 싣는다', () => {
    const { subject, text } = mail();
    expect(subject).toBe('[Polaris Atlas] ATLAS PRD · 새 버전 v1.1.0');
    for (const line of [
      '버전: v1.0.0 → v1.1.0',
      '승인: 승인 전',
      '태그한 사람: 민석',
      '무엇을 바꿨나: 중복 저장을 막음',
      '왜 바꿨나: 문의가 많음',
      '- 요구사항 FR-01 저장 · POST /saves',
      '- 화면 이름 없음',
      URL,
    ]) {
      expect(text.split('\n')).toContain(line);
    }
  });

  it('첫 태그처럼 변경 노트가 없으면 그 줄을 뺀다', () => {
    const { text } = mail({
      fromLabel: null,
      changeSummary: null,
      changeReason: null,
      approved: true,
    });
    expect(text).toContain('버전: v1.1.0');
    expect(text).toContain('승인: 승인됨');
    expect(text).not.toContain('바꿨나');
  });

  it('복원: 되돌림과 사유를 싣고 옛 변경 노트는 싣지 않는다', () => {
    const { subject, text } = mail({
      event: 'restore',
      fromLabel: '1.0.3',
      label: '1.0.2',
      restoreReason: '출시 범위 축소',
    });
    expect(subject).toContain('v1.0.3 → v1.0.2로 되돌림');
    expect(text).toContain('v1.0.3 → v1.0.2로 되돌림');
    expect(text).toContain('복원 사유: 출시 범위 축소');
    expect(text).not.toContain('바꿨나');
  });

  it('글 메일이라 사용자가 쓴 태그 모양 글이 그대로 글자로 간다', () => {
    const message = mail({ changeSummary: '<img src=x onerror=alert(1)>' });
    expect(Object.keys(message).sort()).toEqual(['subject', 'text']);
    expect(message.text).toContain('<img src=x onerror=alert(1)>');
    expect(message.subject).not.toContain('<img');
  });
});

describe('일정 영향 메일 (CD-24)', () => {
  it('응답한 사람 · 버전 · 항목 · 메모 · 버전 창 링크를 싣는다', () => {
    const { subject, text } = scheduleImpactMail({
      target: target({
        response: {
          acknowledgedAt: null,
          appliedAt: null,
          scheduleImpactNote: '이틀 더 걸림',
        },
      }),
      actorName: '하늘',
      url: URL,
    });
    expect(subject).toBe('[Polaris Atlas] ATLAS PRD v1.1.0 · 일정 영향 있음');
    for (const line of [
      '응답한 사람: 하늘',
      '버전: v1.1.0',
      '메모: 이틀 더 걸림',
      '- 요구사항 FR-01 저장 · POST /saves',
      URL,
    ]) {
      expect(text.split('\n')).toContain(line);
    }
  });

  it('버전 창 주소', () => {
    expect(versionsUrl('https://atlas.test', 'team', target())).toBe(URL);
  });
});
