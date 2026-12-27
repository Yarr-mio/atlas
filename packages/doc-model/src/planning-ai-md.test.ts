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

  it('pos 정렬은 로케일과 무관하게 코드 포인트 순(Z < a)으로 고정한다', () => {
    const upper = '00000000-0000-4000-8000-000000000201';
    const lower = '00000000-0000-4000-8000-000000000202';
    const content = baseContent({
      items: {
        [lower]: { type: 'ia_node', pos: 'a', title: '소문자' },
        [upper]: { type: 'ia_node', pos: 'Z', title: '대문자' },
      },
    });
    const result = renderPlanningAiMd(content, PlanningKind.enum.ia);
    expect(result.sections.map((s) => s.itemKey)).toEqual([upper, lower]);
  });

  it('policy 문서의 tableId · columnId 요약과 행별 tableId를 포함한다', () => {
    const tableId = '00000000-0000-4000-8000-000000000301';
    const colId = '00000000-0000-4000-8000-000000000302';
    const rowId = '00000000-0000-4000-8000-000000000303';
    const content = baseContent({
      items: {
        [tableId]: {
          type: 'policy_table',
          pos: 'a',
          title: '결제 정책',
          x: 0,
          y: 0,
        },
        [colId]: {
          type: 'policy_column',
          pos: 'a',
          table: tableId,
          title: '정책명',
          role: 'name',
        },
        [rowId]: {
          type: 'policy_row',
          pos: 'a',
          table: tableId,
          [`cell:${colId}`]: '환불 기준',
        },
      },
    });
    const result = renderPlanningAiMd(content, PlanningKind.enum.policy);
    expect(result.markdown).toContain(`- tableId: ${tableId} (결제 정책)`);
    expect(result.markdown).toContain(`- columnId: ${colId} (정책명 [name])`);
    expect(result.markdown).toContain(`- tableId: ${tableId}\n`);
  });

  it('flow · ia 문서의 flowId/edgeId/linkId 요약과 단계별 flowId를 포함한다', () => {
    const flowId = '00000000-0000-4000-8000-000000000401';
    const stepA = '00000000-0000-4000-8000-000000000402';
    const stepB = '00000000-0000-4000-8000-000000000403';
    const edgeId = '00000000-0000-4000-8000-000000000404';
    const flowResult = renderPlanningAiMd(
      baseContent({
        items: {
          [flowId]: { type: 'flow', pos: 'a', title: '가입 흐름' },
          [stepA]: {
            type: 'flow_step',
            pos: 'a',
            flow: flowId,
            x: 0,
            y: 0,
            stepType: 'start',
            title: '시작',
            width: 100,
            height: 40,
          },
          [stepB]: {
            type: 'flow_step',
            pos: 'b',
            flow: flowId,
            x: 100,
            y: 0,
            stepType: 'end',
            title: '완료',
            width: 100,
            height: 40,
          },
          [edgeId]: {
            type: 'flow_edge',
            pos: 'a',
            flow: flowId,
            from: stepA,
            to: stepB,
            title: '다음',
          },
        },
      }),
      PlanningKind.enum.flow,
    );
    expect(flowResult.markdown).toContain(`- flowId: ${flowId} (가입 흐름)`);
    expect(flowResult.markdown).toContain(
      `- edgeId: ${edgeId} flow=${flowId} ${stepA} -> ${stepB} (다음)`,
    );
    expect(flowResult.markdown).toContain(`- flowId: ${flowId}\n`);

    const nodeA = '00000000-0000-4000-8000-000000000501';
    const nodeB = '00000000-0000-4000-8000-000000000502';
    const linkId = '00000000-0000-4000-8000-000000000503';
    const iaResult = renderPlanningAiMd(
      baseContent({
        items: {
          [nodeA]: { type: 'ia_node', pos: 'a', title: '홈' },
          [nodeB]: { type: 'ia_node', pos: 'b', title: '상세' },
          [linkId]: {
            type: 'ia_link',
            pos: 'a',
            from: nodeA,
            to: nodeB,
            title: '이동',
            direction: 'one_way',
          },
        },
      }),
      PlanningKind.enum.ia,
    );
    expect(iaResult.markdown).toContain(
      `- linkId: ${linkId} (one_way) ${nodeA} -> ${nodeB} (이동)`,
    );
  });

  it('screens 문서의 디자인 캔버스 노드 구조 요약을 포함한다', () => {
    const frameId = '00000000-0000-4000-8000-000000000601';
    const btnId = '00000000-0000-4000-8000-000000000602';
    const result = renderPlanningAiMd(
      baseContent({
        items: {
          [frameId]: {
            type: 'frame',
            pos: 'a',
            parent: null,
            x: 0,
            y: 0,
            width: 1280,
            height: 800,
            name: 'F01-v2',
            screenId: 'F01-v2',
            start: true,
          },
          [btnId]: {
            type: 'text',
            pos: 'b',
            parent: frameId,
            x: 20,
            y: 20,
            width: 120,
            height: 24,
            name: '',
            text: '연결하기',
            clickAction: 'navigate',
            clickTarget: frameId,
          },
        },
      }),
      PlanningKind.enum.screens,
    );
    expect(result.markdown).toContain('## 구조 요약');
    expect(result.markdown).toContain(
      `- nodeId: ${frameId} (frame) parent=root rect=(0,0,1280,800) name="F01-v2" screenId=F01-v2 start`,
    );
    expect(result.markdown).toContain(
      `- nodeId: ${btnId} (text) parent=${frameId} rect=(20,20,120,24) click=navigate:${frameId} text="연결하기"`,
    );
  });
});
