import { describe, expect, it } from 'vitest';
import { PrdContent } from './prd.ts';

const SECTION_ID = '0193f6b0-0000-7000-8000-000000000001';
const ASSET_ID = '0193f6b0-0000-7000-8000-000000000002';
const INFO_MAX = 200;

function contentWith(body: unknown[], info: Record<string, string> = {}) {
  return { info, sections: { [SECTION_ID]: { key: 'overview', body } } };
}

describe('PrdContent (S-6 · PRD-2 · PRD-6)', () => {
  it('블록 · 서식 · 이미지 · 표를 받는다', () => {
    const body = [
      {
        type: 'paragraph',
        content: [{ type: 'text', text: '굵게', marks: { strong: {} } }],
      },
      { type: 'image', attrs: { assetId: ASSET_ID, align: 'center' } },
      {
        type: 'table',
        content: [
          {
            type: 'table_row',
            content: [
              {
                type: 'table_header',
                content: [{ type: 'paragraph', content: [] }],
              },
            ],
          },
        ],
      },
    ];
    expect(PrdContent.safeParse(contentWith(body)).success).toBe(true);
  });

  it('모르는 블록 · 서식 · 절, asset_id 없는 이미지, 너무 긴 정보 칸은 거절한다', () => {
    const rejected = [
      contentWith([{ type: 'iframe', content: [] }]),
      contentWith([
        {
          type: 'paragraph',
          content: [{ type: 'text', text: 'x', marks: { link: {} } }],
        },
      ]),
      contentWith([{ type: 'image', attrs: { assetId: 'nope' } }]),
      contentWith([], { docName: 'x'.repeat(INFO_MAX + 1) }),
      { info: {}, sections: { [SECTION_ID]: { key: 'unknown', body: [] } } },
    ];
    for (const content of rejected) {
      expect(PrdContent.safeParse(content).success).toBe(false);
    }
  });
});
