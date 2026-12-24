import { describe, expect, it } from 'vitest';
import {
  envExample,
  repoAliasesOf,
} from '@/editors/environment/lib/env-example';

const PORT = {
  name: 'PORT',
  description: 'API 포트',
  required: true,
  secret: false,
  example: '3000',
};

describe('envExample', () => {
  it('설명을 주석으로, 예시를 값으로 쓴다', () => {
    expect(envExample([PORT])).toBe('# API 포트\nPORT=3000\n');
  });

  it('비밀 변수는 예시가 남아 있어도 빈 값으로 쓴다', () => {
    const text = envExample([{ ...PORT, name: 'API_KEY', secret: true }]);
    expect(text).toBe('# API 포트\nAPI_KEY=\n');
  });

  it('여러 줄 설명은 줄마다 주석이라 변수로 읽히지 않고, 필수가 아니면 알린다', () => {
    const text = envExample([
      { ...PORT, description: '첫 줄\r\nOTHER=1', required: false },
    ]);
    expect(text).toBe('# 첫 줄\n# OTHER=1\n# 필수 아님\nPORT=3000\n');
  });

  it.each([
    ['http://localhost:3000/?a=1&b=2', 'http://localhost:3000/?a=1&b=2'],
    ['두 낱말 # 주석 아님', "'두 낱말 # 주석 아님'"],
    [`it's "ok"`, `"it's \\"ok\\""`],
    ['한 줄\nOTHER=1', '"한 줄\\nOTHER=1"'],
  ])('값 %j', (example, written) => {
    expect(envExample([{ ...PORT, description: '', example }])).toBe(
      `PORT=${written}\n`,
    );
  });

  it('변수 사이는 한 줄 띄운다', () => {
    const plain = { ...PORT, description: '' };
    expect(envExample([plain, { ...plain, name: 'HOST' }])).toBe(
      'PORT=3000\n\nHOST=3000\n',
    );
  });
});

describe('repoAliasesOf', () => {
  it('레포 없는 변수를 빼고 처음 나온 순서로 한 번씩', () => {
    expect(
      repoAliasesOf([
        { repoAlias: 'BE' },
        { repoAlias: null },
        { repoAlias: 'FE' },
        { repoAlias: 'BE' },
      ]),
    ).toEqual(['BE', 'FE']);
  });
});
