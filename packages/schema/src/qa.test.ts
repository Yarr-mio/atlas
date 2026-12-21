import { describe, expect, it } from 'vitest';
import {
  CreateQaCaseInput,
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
});

describe('QaCaseStatus · qaCaseKey', () => {
  it('상태 다섯 가지를 받는다', () => {
    expect(QaCaseStatus.options).toEqual([
      'preparing',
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
