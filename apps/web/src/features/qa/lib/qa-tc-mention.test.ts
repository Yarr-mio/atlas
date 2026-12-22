import { mentionToken, qaTcEnvResultValue } from '@polaris/schema';
import { describe, expect, it } from 'vitest';
import {
  encodeMentionView,
  insertStoredMention,
  mentionPlainText,
  mentionView,
  pickMention,
  reviseMentionView,
} from '@/features/qa/lib/qa-tc-mention';

const FIRST = '01900000-0000-7000-8000-000000000001';
const SECOND = '01900000-0000-7000-8000-000000000002';

describe('TC 담당자 태그 표기', () => {
  it('저장 표기를 @이름으로 보이고 다시 저장 표기로 바꾼다', () => {
    const stored = `확인 ${mentionToken('김하늘', FIRST)} 완료`;
    const view = mentionView(stored);
    expect(view.text).toBe('확인 @김하늘 완료');
    expect(encodeMentionView(view)).toBe(stored);
    expect(mentionPlainText(stored)).toBe('확인 @김하늘 완료');
  });

  it('동명이인은 위치마다 각자의 사용자 ID를 유지한다', () => {
    const stored = `${mentionToken('김하늘', FIRST)} ${mentionToken('김하늘', SECOND)}`;
    const view = mentionView(stored);
    expect(view.mentions.map((mention) => mention.userId)).toEqual([
      FIRST,
      SECOND,
    ]);
    const edited = reviseMentionView(view, `앞 ${view.text} 뒤`);
    expect(encodeMentionView(edited)).toBe(`앞 ${stored} 뒤`);
  });

  it('태그 앞뒤 글자를 고쳐도 ID를 유지하고 태그 안쪽을 고치면 일반 글자가 된다', () => {
    const stored = `가 ${mentionToken('김하늘', FIRST)} 나`;
    const view = mentionView(stored);
    expect(
      encodeMentionView(reviseMentionView(view, `가가 ${view.text.slice(2)}`)),
    ).toBe(`가가 ${mentionToken('김하늘', FIRST)} 나`);
    expect(
      encodeMentionView(
        reviseMentionView(view, view.text.replace('하늘', '바다')),
      ),
    ).toBe('가 @김바다 나');
  });

  it('이름은 사용자 ID 기준 최신 이름으로 보이고 목록에 없으면 저장된 이름을 쓴다', () => {
    const stored = `${mentionToken('옛이름', FIRST)} ${mentionToken('탈퇴자', SECOND)}`;
    const view = mentionView(stored, [
      { userId: FIRST, name: '새이름', email: 'a@example.com' },
    ]);
    expect(view.text).toBe('@새이름 @탈퇴자');
    expect(encodeMentionView(view)).toBe(stored);
  });

  it('저장 문자열 상한을 넘으면 태그를 넣지 않는다', () => {
    const view = mentionView('@김');
    const member = { userId: FIRST, name: '김하늘', email: 'a@example.com' };
    const query = { start: 0, query: '김' };
    expect(
      pickMention({ view, query, caret: 2, member, maxLength: 2000 })?.view,
    ).toEqual(
      expect.objectContaining({
        mentions: [expect.objectContaining({ userId: FIRST })],
      }),
    );
    expect(
      pickMention({
        view,
        query,
        caret: 2,
        member,
        maxLength: mentionToken('김하늘', FIRST).length,
      }),
    ).toBeNull();
  });

  it('붙여넣은 저장 표기의 멘션 ID를 유지한다', () => {
    const view = mentionView('앞 뒤');
    const next = insertStoredMention(
      view,
      { start: 2, end: 2 },
      mentionToken('김하늘', FIRST),
    );
    expect(next.text).toBe('앞 @김하늘뒤');
    expect(encodeMentionView(next)).toBe(
      `앞 ${mentionToken('김하늘', FIRST)}뒤`,
    );
  });
});

describe('TC 결과 표기 인식', () => {
  it.each([
    ['성공', 'pass'],
    ['완료', 'pass'],
    [' PASS ', 'pass'],
    ['P', 'pass'],
    ['실패', 'fail'],
    ['Fail', 'fail'],
    [' f ', 'fail'],
    ['진행 중', 'in_progress'],
    ['In Progress', 'in_progress'],
    ['in_progress', 'in_progress'],
    ['할 일', null],
    ['진행 전', null],
    ['N/A', null],
    ['na', null],
    ['Block', 'in_progress'],
    ['', null],
    ['   ', null],
  ])('%s 표기를 저장 값으로 읽는다', (text, expected) => {
    expect(qaTcEnvResultValue(text)).toBe(expected);
  });

  it('모르는 값은 변환하지 않는다', () => {
    expect(qaTcEnvResultValue('보류')).toBeUndefined();
  });
});
