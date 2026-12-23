import { describe, expect, it } from 'vitest';
import {
  hasSecret,
  maskSecrets,
  SECRET_REMOVED_MARK as MARK,
} from './secret-text.ts';

/** 가짜 값. 비밀 검사 도구에 걸리지 않게 나눠 적는다 */
const LINE = ['MIIEpAIBAAKC', 'AQEA1234567890'].join('');
const LAST = 'aB3dEf==';
const KIND = 'RSA PRIVATE KEY';
const HEAD = `-----BEGIN ${KIND}-----`;
const TAIL = `-----END ${KIND}-----`;
const lines = [HEAD, LINE, LINE, LAST, TAIL];

describe('개인 키는 줄을 어떻게 이었든 통째로 지운다(AC-CM-07)', () => {
  it.each([
    ['그대로', lines.join('\n')],
    ['줄바꿈 없음', lines.join('')],
    ['빈칸', lines.join(' ')],
    ['셸 줄 잇기', lines.join('\\\n')],
    ['이스케이프', lines.join('\\n')],
    ['두 번 이스케이프', lines.join('\\\\n')],
    ['주소 인코딩', lines.join('%0A')],
    ['HTML 문자', lines.join('&#10;')],
    ['HTML 줄바꿈', lines.join('<br>\n')],
    ['목록', lines.join('\n- ')],
    ['diff', lines.join('\n-')],
    ['백틱', lines.join('`\n`')],
    ['JS 문자열 잇기', lines.join("\\n' +\n  '")],
    ['PHP 문자열 잇기', lines.join("' .\n  '")],
    ['보이지 않는 글자', lines.join('\u200B\n\uFEFF')],
    [
      '다른 헤더',
      [HEAD, 'Comment: 배포용 키', '', LINE, LAST, TAIL].join('\n'),
    ],
    ['글이 끼어든 키', [HEAD, LINE, '(가운데 줄임)', LINE, TAIL].join('\n')],
  ])('%s', (_, key) => {
    const masked = maskSecrets(`앞 ${key} 뒤`);
    expect(masked).toBe(`앞 ${MARK} 뒤`);
    expect(hasSecret(masked)).toBe(false);
  });

  it.each([
    ['그대로', '\n'],
    ['줄바꿈 없음', ''],
    ['셸 줄 잇기', '\\\n'],
    ['두 번 이스케이프', '\\\\n'],
    ['HTML 문자', '&#10;'],
    ['HTML 줄바꿈', '<br>\n'],
    ['목록', '\n- '],
    ['JS 문자열 잇기', "\\n' +\n  '"],
  ])('끝글이 없으면 마지막 줄까지만: %s', (_, joint) => {
    const key = [HEAD, LINE, LINE, LAST].join(joint);
    expect(maskSecrets(`${key}\n금요일에 배포한다`)).toBe(
      `${MARK}\n금요일에 배포한다`,
    );
  });

  it('끝글이 없는 키 뒤의 글은 남긴다', () => {
    const key = [HEAD, 'Proc-Type: 4,ENCRYPTED', '', LINE].join('\n');
    for (const rest of [
      '\nok 10 분',
      '\n3시에 배포',
      '\n\nthen deploy it',
      '\nnpm run deployProductionServer',
    ]) {
      expect(maskSecrets(`${key}${rest}`)).toBe(`${MARK}${rest}`);
    }
  });

  it.each([
    `\`${HEAD}\`와 \`${TAIL}\` 사이에 키를 넣는다`,
    [HEAD, '여기에 콘솔에서 받은 키를 넣는다', TAIL].join('\n'),
    [HEAD, 'see https://docs.example.com/security/private/keys', TAIL].join(
      '\n',
    ),
    [
      HEAD,
      'DocumentStoreService가 https://github.com/Yarr/AtlasServer 에서 읽는다',
      TAIL,
    ].join('\n'),
    `${HEAD} is the first line of the file`,
    HEAD,
  ])('키 내용이 없는 설명은 그대로 둔다: %s', (text) => {
    expect(maskSecrets(text)).toBe(text);
  });
});
