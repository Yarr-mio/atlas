import {
  AnchorKind,
  DOC_SCHEMA_VERSION,
  type DocumentContent,
  LinkKind,
  PlanningKind,
} from '@polaris/schema';
import { describe, expect, it } from 'vitest';
import { renderPlanningAiMd } from './planning-ai-md.ts';

const SECTION_OVERVIEW = '00000000-0000-4000-8000-000000000001';
const SECTION_GOALS = '00000000-0000-4000-8000-000000000002';
const FR_1 = '00000000-0000-4000-8000-000000000010';
const FR_DELETED = '00000000-0000-4000-8000-000000000011';
const TARGET_DOC = '00000000-0000-4000-8000-000000000099';
const TARGET_ITEM = '00000000-0000-4000-8000-000000000098';
const LINK_ID = '00000000-0000-4000-8000-000000000050';

function baseContent(
  overrides: Partial<DocumentContent> = {},
): DocumentContent {
  return {
    meta: { schemaVersion: DOC_SCHEMA_VERSION },
    items: {},
    links: {},
    ...overrides,
  };
}

describe('renderPlanningAiMd', () => {
  it('빈 문서는 안내 문구를 돌려준다', () => {
    const result = renderPlanningAiMd(baseContent(), PlanningKind.enum.ia);
    expect(result.sections).toEqual([]);
    expect(result.markdown).toBe('# IA\n\n아직 내용이 없습니다.\n');
  });

  it('PRD 문서 정보 · 절 · 요구사항 · 링크를 순서대로 렌더하고 삭제 항목은 제외한다', () => {
    const content = baseContent({
      prd: {
        info: {
          docName: 'Polaris PRD',
          author: '효찬',
        },
        sections: {
          [SECTION_GOALS]: {
            key: 'goals',
            body: [
              {
                type: 'paragraph',
                content: [{ type: 'text', text: '핵심 목표' }],
              },
            ],
          },
          [SECTION_OVERVIEW]: {
            key: 'overview',
            body: [
              {
                type: 'paragraph',
                content: [{ type: 'text', text: '개요 첫 줄\n개요 둘째 줄' }],
              },
            ],
          },
        },
      },
      items: {
        [FR_1]: {
          type: 'req_row',
          pos: 'a',
          code: 'FR-01',
          title: '로그인',
          description: '이메일 로그인 지원',
        },
        [FR_DELETED]: {
          type: 'req_row',
          pos: 'b',
          deleted: true,
          code: 'FR-02',
          title: '삭제된 요구사항',
        },
      },
      links: {
        [LINK_ID]: {
          source: FR_1,
          targetDocument: TARGET_DOC,
          targetItem: TARGET_ITEM,
          kind: LinkKind.enum.trace,
        },
      },
    });

    const result = renderPlanningAiMd(content, PlanningKind.enum.prd);
    expect(result.sections.map((s) => s.itemKey)).toEqual([
      SECTION_OVERVIEW,
      SECTION_GOALS,
      FR_1,
    ]);
    expect(result.markdown).toContain('## 문서 정보');
    expect(result.markdown).toContain('- 문서명: Polaris PRD');
    expect(result.markdown).toContain('- 작성자: 효찬');
    expect(result.markdown).toContain(
      `## 개요   <!-- anchor: ${SECTION_OVERVIEW} -->`,
    );
    expect(result.markdown).toContain('  개요 첫 줄\n  개요 둘째 줄');
    expect(result.markdown).toContain(
      `## [FR-01] 로그인   <!-- anchor: ${FR_1} -->`,
    );
    expect(result.markdown).toContain(
      `- link (trace): ${TARGET_DOC}#${TARGET_ITEM}`,
    );
    expect(result.markdown).not.toContain('FR-02');
    expect(result.markdown).not.toContain('삭제된 요구사항');
    expect(result.sections[2]?.anchorKind).toBe(AnchorKind.enum.requirement);
  });

  it('IA · flow · screens 등 일반 기획 문서 항목을 pos 순으로 렌더한다', () => {
    const first = '00000000-0000-4000-8000-000000000101';
    const second = '00000000-0000-4000-8000-000000000102';
    const content = baseContent({
      items: {
        [second]: { type: 'ia_node', pos: 'b', title: '마이페이지' },
        [first]: { type: 'ia_node', pos: 'a', title: '홈' },
      },
    });

    const result = renderPlanningAiMd(content, PlanningKind.enum.ia);
    expect(result.sections.map((s) => s.label)).toEqual(['홈', '마이페이지']);
    expect(result.markdown).toContain(`<!-- anchor: ${first} -->`);
    expect(result.markdown).toContain(`<!-- anchor: ${second} -->`);
  });
});
