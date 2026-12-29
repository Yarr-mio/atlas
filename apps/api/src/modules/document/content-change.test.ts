import { ProposalOpKind } from '@polaris/schema';
import { describe, expect, it } from 'vitest';
import {
  changeKindOf,
  type FieldChange,
} from '@/modules/document/content-change.ts';

const { create, edit, delete: remove } = ProposalOpKind.enum;

const change = (
  before: string | null,
  after: string | null,
  isProperty = false,
): FieldChange => ({ before, after, isProperty });

describe('추가 · 수정 · 삭제 판정', () => {
  it.each<[string, FieldChange[], ProposalOpKind]>([
    ['빈 칸을 채움', [change(null, '새 글')], create],
    ['있던 글을 바꿈', [change('이전', '새 글')], edit],
    ['있던 글을 비움', [change('이전', null)], remove],
    ['빈 칸 여럿을 채움', [change(null, 'a'), change(null, 'b')], create],
    [
      '빈 칸을 채우며 있던 글도 바꿈',
      [change(null, 'a'), change('b', 'c')],
      edit,
    ],
    [
      '한 칸은 채우고 한 칸은 비움',
      [change(null, 'a'), change('b', null)],
      edit,
    ],
    [
      '있던 글은 그대로 두고 빈 칸만 채움',
      [change('같은 글', '같은 글'), change(null, 'a')],
      create,
    ],
    ['없던 속성을 넣음', [change(null, '#ffffff', true)], edit],
    [
      '빈 칸을 채우며 속성도 바꿈',
      [change(null, 'a'), change('화면', '분기', true)],
      edit,
    ],
    ['바뀌는 것이 없음', [change('a', 'a'), change(null, null)], edit],
  ])('%s', (_name, changes, expected) => {
    expect(changeKindOf(changes)).toBe(expected);
  });
});
