import { describe, expect, it } from 'vitest';
import { DOC_SCHEMA_VERSION } from './document.ts';
import { IaDocumentContent } from './ia.ts';
import { PLANNING_CONTENT } from './planning-content.ts';

const ROOT = '00000000-0000-4000-8000-000000000001';
const CHILD = '00000000-0000-4000-8000-000000000002';
const LINK = '00000000-0000-4000-8000-000000000003';

function content(items: Record<string, unknown>) {
  return { meta: { schemaVersion: DOC_SCHEMA_VERSION }, items, links: {} };
}

const root = {
  type: 'ia_node',
  title: '서비스',
  kind: 'service',
  parent: null,
  pos: 'a0',
};

describe('IaDocumentContent', () => {
  it('노드(이름 · 구분 · 부모)와 이동 연결(출발 · 도착 · 이름 · 방향)을 받는다', () => {
    const result = IaDocumentContent.safeParse(
      content({
        [ROOT]: root,
        [CHILD]: {
          type: 'ia_node',
          title: '홈',
          kind: 'main_menu',
          parent: ROOT,
          pos: 'a1',
        },
        [LINK]: {
          type: 'ia_link',
          from: ROOT,
          to: CHILD,
          title: '저장',
          direction: 'two_way',
          pos: 'a2',
        },
      }),
    );
    expect(result.success).toBe(true);
  });

  it('구분 · 방향이 정해진 값이 아니거나 IA 항목 모양이 아니면 거절한다', () => {
    const bad = [
      { ...root, kind: 'page' },
      { ...root, parent: 'not-a-uuid' },
      {
        type: 'ia_link',
        from: ROOT,
        to: CHILD,
        title: '',
        direction: 'both',
        pos: 'a0',
      },
      { title: '아무 항목', pos: 'a0' },
    ];
    for (const item of bad) {
      expect(
        IaDocumentContent.safeParse(content({ [ROOT]: item })).success,
      ).toBe(false);
    }
  });

  it('IA 문서 저장 검증으로 쓴다', () => {
    expect(PLANNING_CONTENT.ia).toBe(IaDocumentContent);
  });
});
