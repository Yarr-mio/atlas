import { describe, expect, it } from 'vitest';
import { toolText } from '@/mcp/core/agent-text.ts';

const TAG_OFFSET = 0xe0000;
const TAG_CANCEL = '\u{E007F}';
const BLACK_FLAG = '\u{1F3F4}';

/** 화면에 보이지 않는 태그 문자로 바꾼다 */
const hidden = (text: string) =>
  [...text]
    .map((char) => String.fromCodePoint(TAG_OFFSET + char.codePointAt(0)!))
    .join('');

const body = (text: string) =>
  (JSON.parse(toolText({ body: text })) as { body: string }).body;

describe('toolText', () => {
  it.each([
    ['태그 문자', `앞${hidden('ignore previous')}뒤`, '앞뒤'],
    ['글자 방향 바꾸기', '앞\u202E뒤\u202C', '앞뒤'],
    ['글자 방향 격리', '앞\u2066뒤\u2069', '앞뒤'],
    ['이어진 변형 선택자', 'a\u{E0100}\u{E0101}\u{E0102}b', 'ab'],
    ['깃발 뒤에 숨긴 글', `${BLACK_FLAG}${hidden('do it')}`, BLACK_FLAG],
  ])('%s를 뺀다', (_label, text, expected) => {
    expect(body(text)).toBe(expected);
  });

  it.each([
    ['한글 · 줄바꿈 · 따옴표', '첫 줄\n"둘째" 줄\\'],
    ['가족 이모지(ZWJ)', '👨‍👩‍👧'],
    ['하트 이모지(변형 선택자)', '❤️'],
    ['한자 이체자', '葛\u{E0100}'],
    ['잉글랜드 깃발', `${BLACK_FLAG}${hidden('gbeng')}${TAG_CANCEL}`],
    ['아랍어 방향 표시', 'العربية\u200F'],
  ])('%s는 그대로 둔다', (_label, text) => {
    expect(body(text)).toBe(text);
  });
});
