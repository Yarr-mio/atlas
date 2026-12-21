import { mentionToken, parseMentionIds } from '@polaris/schema';
import { describe, expect, it } from 'vitest';
import {
  editableBody,
  encodeMentions,
  insertMention,
  mentionCandidates,
  mentionQueryAt,
} from '@/features/comments/lib/mention-text';

const HANEUL = '0193f6b0-0000-7000-8000-000000000002';
const HAN = '0193f6b0-0000-7000-8000-000000000003';

describe('멘션 입력 (CM-3 · CM+2)', () => {
  it('커서 앞 @검색어를 찾는다. 글자 사이 @ · 띄어쓰기가 든 것은 아니다', () => {
    expect(mentionQueryAt('확인 @하', 5)).toEqual({ start: 3, query: '하' });
    expect(mentionQueryAt('@', 1)).toEqual({ start: 0, query: '' });
    expect(mentionQueryAt('a@b.c', 5)).toBeNull();
    expect(mentionQueryAt('@하늘 확인', 6)).toBeNull();
  });

  it('고르면 @이름 + 띄어쓰기로 바꾸고 커서를 그 뒤에 둔다', () => {
    const text = '확인 @하 부탁';
    const at = mentionQueryAt(text, 5);
    expect(at && insertMention(text, at, 5, '하늘')).toEqual({
      text: '확인 @하늘  부탁',
      caret: 7,
    });
  });

  it('보낼 때 남아 있는 @이름만 표기로, 긴 이름부터 바꾼다', () => {
    const body = encodeMentions('@하늘 @한 확인 ', [
      { name: '한', userId: HAN },
      { name: '하늘', userId: HANEUL },
    ]);
    expect(body).toBe(
      `${mentionToken('하늘', HANEUL)} ${mentionToken('한', HAN)} 확인`,
    );
    expect(parseMentionIds(body)).toEqual([HANEUL, HAN]);
    expect(encodeMentions('지웠음', [{ name: '하늘', userId: HANEUL }])).toBe(
      '지웠음',
    );
  });

  it('고칠 때는 표기를 @이름으로 되돌린다', () => {
    expect(editableBody(`${mentionToken('하늘', HANEUL)} 확인`)).toEqual({
      text: '@하늘 확인',
      picked: [{ name: '하늘', userId: HANEUL }],
    });
  });

  it('후보는 이름 · 메일로 찾는다', () => {
    const members = [
      { userId: HANEUL, name: '하늘', email: 'sky@example.com' },
      { userId: HAN, name: '한결', email: 'han@example.com' },
    ];
    expect(mentionCandidates(members, 'sky').map(({ name }) => name)).toEqual([
      '하늘',
    ]);
    expect(mentionCandidates(members, '').length).toBe(2);
  });
});
