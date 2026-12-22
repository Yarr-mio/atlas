import { describe, expect, it } from 'vitest';
import {
  CreateQaCaseInput,
  QA_CASE_SEQ_MAX,
  QaCaseSeq,
  QaCaseSeqParam,
  QaCaseStatus,
  UpdateQaCaseInput,
  qaCaseKey,
} from './qa.ts';

const ASSIGNEE = '0193f6b0-0000-7000-8000-000000000001';

describe('CreateQaCaseInput', () => {
  it('이름과 담당자 1명 이상이면 받는다', () => {
    const parsed = CreateQaCaseInput.parse({
      name: '로그인 흐름',
      assigneeIds: [ASSIGNEE],
    });
    expect(parsed.assigneeIds).toEqual([ASSIGNEE]);
  });

  it('담당자 0명이면 거절한다', () => {
    expect(
      CreateQaCaseInput.safeParse({ name: '로그인 흐름', assigneeIds: [] })
        .success,
    ).toBe(false);
  });

  it('이름이 비면 거절한다', () => {
    expect(
      CreateQaCaseInput.safeParse({ name: '  ', assigneeIds: [ASSIGNEE] })
        .success,
    ).toBe(false);
  });

  it('테스트 대상이 없어도 받고 중복은 거절한다', () => {
    expect(
      CreateQaCaseInput.parse({
        name: '로그인 흐름',
        assigneeIds: [ASSIGNEE],
        targets: [],
      }).targets,
    ).toEqual([]);
    const target = {
      documentId: '0193f6b0-0000-7000-8000-0000000000d1',
      itemKey: '0193f6b0-0000-7000-8000-0000000000d2',
    };
    expect(
      CreateQaCaseInput.safeParse({
        name: '로그인 흐름',
        assigneeIds: [ASSIGNEE],
        targets: [target, target],
      }).success,
    ).toBe(false);
  });
});

describe('UpdateQaCaseInput', () => {
  it('담당자를 빈 목록으로 바꾸면 거절한다', () => {
    expect(UpdateQaCaseInput.safeParse({ assigneeIds: [] }).success).toBe(
      false,
    );
  });

  it('바꿀 값이 없으면 거절한다', () => {
    expect(UpdateQaCaseInput.safeParse({}).success).toBe(false);
  });

  it('테스트 대상을 빈 목록으로 바꿀 수 있다', () => {
    expect(UpdateQaCaseInput.safeParse({ targets: [] }).success).toBe(true);
  });
});

describe('QaCaseStatus · qaCaseKey', () => {
  it('상태 여섯 가지를 받는다', () => {
    expect(QaCaseStatus.options).toEqual([
      'preparing',
      'in_progress',
      'first_test',
      'second_test',
      'awaiting_confirmation',
      'done',
    ]);
  });

  it('번호를 QA-n 표기로 만든다', () => {
    expect(qaCaseKey(3)).toBe('QA-3');
  });
});

describe('QaCaseSeq', () => {
  it('1과 상한은 받고, 0 · 소수 · 상한 초과는 거절한다', () => {
    expect(QaCaseSeq.parse('1')).toBe(1);
    expect(QaCaseSeq.parse(String(QA_CASE_SEQ_MAX))).toBe(QA_CASE_SEQ_MAX);
    expect(QaCaseSeq.safeParse('0').success).toBe(false);
    expect(QaCaseSeq.safeParse('1.5').success).toBe(false);
    expect(QaCaseSeq.safeParse(String(QA_CASE_SEQ_MAX + 1)).success).toBe(
      false,
    );
  });

  it('경로 파라미터로 팀 · 프로젝트 · seq를 받는다', () => {
    expect(
      QaCaseSeqParam.parse({ ws: 'polaris', projectKey: 'ATLAS', seq: '3' }),
    ).toEqual({ ws: 'polaris', projectKey: 'ATLAS', seq: 3 });
  });
});
