import { DOC_SCHEMA_VERSION, type DocumentContent } from '@polaris/schema';
import { describe, expect, it } from 'vitest';
import { documentHash } from '@/modules/document/document-hash.ts';

const ITEM_A = '0193f0a0-0000-7000-8000-000000000001';
const ITEM_B = '0193f0a0-0000-7000-8000-000000000002';

function content(items: DocumentContent['items']): DocumentContent {
  return { meta: { schemaVersion: DOC_SCHEMA_VERSION }, items, links: {} };
}

describe('문서 내용 해시 (저장 L3 · CD-11)', () => {
  it('같은 내용이면 같은 해시다', () => {
    const first = content({ [ITEM_A]: { pos: 'a0', title: '로그인' } });
    const second = content({ [ITEM_A]: { pos: 'a0', title: '로그인' } });
    expect(documentHash(first)).toBe(documentHash(second));
  });

  it('칸 순서가 달라도 같은 해시다', () => {
    const first = content({
      [ITEM_A]: { pos: 'a0', title: '로그인', code: 'FR-01' },
      [ITEM_B]: { pos: 'a1', title: '가입' },
    });
    const second = content({
      [ITEM_B]: { title: '가입', pos: 'a1' },
      [ITEM_A]: { code: 'FR-01', title: '로그인', pos: 'a0' },
    });
    expect(documentHash(first)).toBe(documentHash(second));
  });

  it('내용이 다르면 해시가 다르다', () => {
    const before = content({ [ITEM_A]: { pos: 'a0', title: '로그인' } });
    const after = content({ [ITEM_A]: { pos: 'a0', title: '로그아웃' } });
    expect(documentHash(before)).not.toBe(documentHash(after));
  });
});
