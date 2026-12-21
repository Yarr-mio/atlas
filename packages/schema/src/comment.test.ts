import { describe, expect, it } from 'vitest';
import {
  commentPlainText,
  commentSegments,
  rewriteMentions,
  CommentTarget,
  type CommentThread,
  mentionToken,
  openThreadCount,
  parseMentionIds,
} from './comment.ts';

const MINSEOK = '0193f6b0-0000-7000-8000-000000000001';
const HANEUL = '0193f6b0-0000-7000-8000-000000000002';

describe('멘션 파싱 (CM-3)', () => {
  it('본문의 멘션 id를 겹침 없이 나온 순서로', () => {
    const body = `${mentionToken('하늘', HANEUL)} 확인 부탁 ${mentionToken('민석', MINSEOK)} ${mentionToken('하늘', HANEUL)}`;
    expect(parseMentionIds(body)).toEqual([HANEUL, MINSEOK]);
  });

  it('표기가 아닌 @는 멘션이 아니다', () => {
    expect(parseMentionIds('@하늘 메일 a@b.c')).toEqual([]);
    expect(parseMentionIds('@[하늘](mention:not-a-uuid)')).toEqual([]);
  });

  it('글 · 멘션 조각과 @이름 글로 바꾼다', () => {
    const body = `${mentionToken('하늘', HANEUL)} 비회원 안내`;
    expect(commentSegments(body)).toEqual([
      { type: 'mention', name: '하늘', userId: HANEUL },
      { type: 'text', text: ' 비회원 안내' },
    ]);
    expect(commentPlainText(body)).toBe('@하늘 비회원 안내');
  });

  it('표기마다 바꿔 쓴다(이름 맞추기 · 글로 바꾸기)', () => {
    const body = `${mentionToken('관리자', HANEUL)} 확인 ${mentionToken('남', MINSEOK)}`;
    expect(
      rewriteMentions(body, (name, userId) =>
        userId === HANEUL ? mentionToken('하늘', userId) : `@${name}`,
      ),
    ).toBe(`${mentionToken('하늘', HANEUL)} 확인 @남`);
  });

  it('이름의 ]는 빼고 표기한다', () => {
    expect(parseMentionIds(mentionToken('하]늘', HANEUL))).toEqual([HANEUL]);
  });
});

describe('해결 개수 (AC-PE-24)', () => {
  const thread = (status: 'open' | 'resolved') => ({ status }) as CommentThread;

  it('미해결만 센다', () => {
    expect(
      openThreadCount([thread('open'), thread('resolved'), thread('open')]),
    ).toBe(2);
    expect(openThreadCount([thread('resolved')])).toBe(0);
  });
});

describe('CommentTarget', () => {
  it('블록 위치는 base64, 행은 item id', () => {
    expect(
      CommentTarget.safeParse({ type: 'block', position: 'AQID' }).success,
    ).toBe(true);
    expect(
      CommentTarget.safeParse({ type: 'block', position: '***' }).success,
    ).toBe(false);
    expect(
      CommentTarget.safeParse({ type: 'row', itemKey: HANEUL }).success,
    ).toBe(true);
  });

  it('핀은 요소 id와 0 ~ 1 상대 위치', () => {
    const pin = { type: 'pin', itemKey: HANEUL, x: 0.25, y: 1 };
    expect(CommentTarget.safeParse(pin).success).toBe(true);
    expect(CommentTarget.safeParse({ ...pin, x: 1.2 }).success).toBe(false);
    expect(CommentTarget.safeParse({ ...pin, y: -0.1 }).success).toBe(false);
  });
});
