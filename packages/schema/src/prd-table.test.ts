import { describe, expect, it } from 'vitest';
import { PrdDocumentContent } from './prd-table.ts';

const ITEM_ID = '0193f6b0-0000-7000-8000-000000000001';

function contentWith(item: Record<string, unknown>) {
  return {
    meta: { schemaVersion: 1 },
    items: { [ITEM_ID]: { pos: 'a0', ...item } },
    links: {},
  };
}

describe('PrdDocumentContent (S-6 · PRD-9)', () => {
  it('표 행과 종류 칸이 없는 항목을 받는다', () => {
    for (const item of [
      { type: 'prd_requirement', code: 'FR-01', title: '공고 저장' },
      { type: 'prd_user', userType: '회원', needs: '' },
      { type: 'prd_risk', risk: '네트워크 오류' },
      { title: '로그인' },
    ]) {
      expect(PrdDocumentContent.safeParse(contentWith(item)).success).toBe(
        true,
      );
    }
  });

  it('모르는 종류 · 글자가 아닌 칸은 거절한다', () => {
    for (const item of [
      { type: 'prd_unknown' },
      { type: 'prd_user', userType: 3 },
    ]) {
      expect(PrdDocumentContent.safeParse(contentWith(item)).success).toBe(
        false,
      );
    }
  });
});
