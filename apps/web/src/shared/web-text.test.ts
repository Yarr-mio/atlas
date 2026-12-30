import { describe, expect, it } from 'vitest';
import { hasWebAddress, webTextParts } from '@/shared/web-text';

function linksIn(text: string) {
  return webTextParts(text).flatMap(({ text: shown, href }) =>
    href === null ? [] : [[shown, href]],
  );
}

describe('글 속 웹 주소', () => {
  it('앞뒤 글과 위치를 유지하며 주소만 나눈다', () => {
    expect(webTextParts('로그 https://a.dev/x?q=1#top 확인')).toEqual([
      { text: '로그 ', start: 0, href: null },
      {
        text: 'https://a.dev/x?q=1#top',
        start: 3,
        href: 'https://a.dev/x?q=1#top',
      },
      { text: ' 확인', start: 26, href: null },
    ]);
  });

  it.each([
    ['https://a.dev/x.', 'https://a.dev/x'],
    ['(https://a.dev/x)', 'https://a.dev/x'],
    ['https://a.dev/x_(y)', 'https://a.dev/x_(y)'],
    ['https://a.dev에서', 'https://a.dev'],
    ['http://localhost:3000/a, 다음', 'http://localhost:3000/a'],
  ])('%s 의 문장부호와 조사는 주소에서 뺀다', (text, shown) => {
    expect(linksIn(text).map(([address]) => address)).toEqual([shown]);
  });

  it('www로 시작하면 https 주소로 연다', () => {
    expect(linksIn('www.example.com/a')).toEqual([
      ['www.example.com/a', 'https://www.example.com/a'],
    ]);
  });

  it('한 줄에 있는 주소를 모두 찾는다', () => {
    expect(linksIn('https://a.dev, https://b.dev')).toHaveLength(2);
  });

  it.each(['', '경로 /var/log', 'javascript:alert(1)', 'https://', 'v1.2.3'])(
    '%s 는 링크로 만들지 않는다',
    (text) => {
      expect(hasWebAddress(text)).toBe(false);
    },
  );
});
