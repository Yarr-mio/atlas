import { describe, expect, it } from 'vitest';
import {
  canSubmitCreate,
  createQaCaseBody,
} from '@/features/qa/lib/create-input';

const ASSIGNEE = '0193f6b0-0000-7000-8000-000000000001';

const BASE = {
  name: ' 로그인 흐름 ',
  targets: [],
  refs: [],
  assigneeIds: [ASSIGNEE],
  dueOn: '',
  scale: 'full' as const,
  build: '',
};

describe('createQaCaseBody', () => {
  it('빈 개발 문서는 refs를 보내지 않고, 공백은 뺀다', () => {
    expect(createQaCaseBody(BASE)).toEqual({
      name: '로그인 흐름',
      assigneeIds: [ASSIGNEE],
      scale: 'full',
      targets: [],
    });
    expect(
      createQaCaseBody({
        ...BASE,
        refs: [
          {
            kind: 'branch',
            id: '0193f6b0-0000-7000-8000-0000000000c1',
            label: '  feat/login  ',
          },
        ],
        build: ' 1.0 ',
      }),
    ).toMatchObject({
      refs: ['feat/login'],
      build: '1.0',
    });
    expect(createQaCaseBody(BASE)).not.toHaveProperty('target');
  });

  it('고른 테스트 대상은 documentId와 itemKey만 보낸다', () => {
    expect(
      createQaCaseBody({
        ...BASE,
        targets: [
          {
            documentId: '0193f6b0-0000-7000-8000-0000000000d1',
            itemKey: '0193f6b0-0000-7000-8000-0000000000d2',
            documentKind: 'prd',
            kind: 'requirement',
            label: '로그인',
            code: 'FR-01',
            deleted: false,
          },
        ],
      }).targets,
    ).toEqual([
      {
        documentId: '0193f6b0-0000-7000-8000-0000000000d1',
        itemKey: '0193f6b0-0000-7000-8000-0000000000d2',
      },
    ]);
  });
});

describe('canSubmitCreate', () => {
  it('이름과 담당자가 있어야 한다', () => {
    expect(canSubmitCreate(BASE)).toBe(true);
    expect(canSubmitCreate({ ...BASE, name: '  ' })).toBe(false);
    expect(canSubmitCreate({ ...BASE, assigneeIds: [] })).toBe(false);
  });
});
