import { describe, expect, it } from 'vitest';
import {
  canSubmitCreate,
  createQaCaseBody,
} from '@/features/qa/lib/create-input';

const ASSIGNEE = '0193f6b0-0000-7000-8000-000000000001';

const BASE = {
  name: ' 로그인 흐름 ',
  target: ' FR-01 ',
  branch: '',
  assigneeIds: [ASSIGNEE],
  dueOn: '',
  scale: 'full' as const,
  build: '',
};

describe('createQaCaseBody', () => {
  it('빈 브랜치는 refs를 보내지 않고, 공백은 뺀다', () => {
    expect(createQaCaseBody(BASE)).toEqual({
      name: '로그인 흐름',
      assigneeIds: [ASSIGNEE],
      scale: 'full',
    });
    expect(
      createQaCaseBody({ ...BASE, branch: '  feat/login  ', build: ' 1.0 ' }),
    ).toMatchObject({
      refs: ['feat/login'],
      build: '1.0',
    });
    expect(createQaCaseBody(BASE)).not.toHaveProperty('target');
  });
});

describe('canSubmitCreate', () => {
  it('이름과 담당자가 있어야 한다', () => {
    expect(canSubmitCreate(BASE)).toBe(true);
    expect(canSubmitCreate({ ...BASE, name: '  ' })).toBe(false);
    expect(canSubmitCreate({ ...BASE, assigneeIds: [] })).toBe(false);
  });
});
