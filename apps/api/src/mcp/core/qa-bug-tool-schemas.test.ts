import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import {
  CreateQaBugDraftToolInput,
  QA_BUG_DRAFT_FIELD_GUIDE,
} from '@/mcp/core/qa-bug-tool-schemas.ts';

const BASE = { projectKey: 'ATLAS', title: '결제 오류' };

const messagesOf = (input: Record<string, unknown>) =>
  CreateQaBugDraftToolInput.safeParse({ ...BASE, ...input }).error?.issues.map(
    ({ message }) => message,
  ) ?? [];

/** 에이전트가 tools/list로 받는 칸 설명 */
const descriptions = new Map(
  Object.entries(
    z.toJSONSchema(CreateQaBugDraftToolInput, { io: 'input' }).properties ?? {},
  ).map(([key, value]) => [
    key,
    typeof value === 'object' ? value.description : undefined,
  ]),
);

describe('create_qa_bug_report_draft 입력 스키마', () => {
  it('장애 초안은 받지 않고 장애 리포트 메뉴를 안내한다', () => {
    expect(messagesOf({ kind: 'incident' })).toEqual([
      expect.stringContaining('장애 리포트 메뉴'),
    ]);
    expect(descriptions.has('symptom')).toBe(false);
  });

  it('칸 설명에 쓸 수 있는 종류와 줄바꿈 안내가 있다', () => {
    for (const key of ['deviceInfo', 'repro', 'reproSteps', 'actualResult']) {
      expect(descriptions.get(key)).toContain('kind=bug 전용');
    }
    for (const key of ['currentUi', 'wantedChange', 'keepImpact']) {
      expect(descriptions.get(key)).toContain('kind=improvement 전용');
    }
    expect(descriptions.get('reproSteps')).toContain('실제 줄바꿈');
  });

  it('다른 종류의 칸을 보내면 종류별 칸을 알려 준다', () => {
    expect(messagesOf({ kind: 'bug', wantedChange: '버튼 색' })).toEqual([
      expect.stringContaining(QA_BUG_DRAFT_FIELD_GUIDE),
    ]);
    expect(messagesOf({ kind: 'bug', wantedChange: null })).toEqual([]);
    expect(messagesOf({ kind: 'improvement', reproSteps: '1. 결제' })).toEqual([
      expect.stringContaining('reproSteps'),
    ]);
  });
});
