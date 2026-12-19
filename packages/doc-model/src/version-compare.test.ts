import type { DocItem, DocumentContent, PrdContent } from '@polaris/schema';
import { describe, expect, it } from 'vitest';
import { compareVersions } from './version-compare.ts';

const id = (n: number) =>
  `00000000-0000-4000-8000-${n.toString(16).padStart(12, '0')}`;

function doc(
  items: Record<string, DocItem>,
  prd?: PrdContent,
): DocumentContent {
  return {
    meta: { schemaVersion: 1 },
    items,
    links: {},
    ...(prd ? { prd } : {}),
  };
}

const paragraph = (text: string) => [
  { type: 'paragraph' as const, content: [{ type: 'text' as const, text }] },
];

describe('버전 비교 (C15-2)', () => {
  describe('PRD: FR 행 · 절 본문', () => {
    const fr = (pos: string, code: string, title: string, detail: string) => ({
      pos,
      type: 'prd_requirement',
      code,
      title,
      detail,
    });
    const prd = (overview: string): PrdContent => ({
      info: {},
      sections: {
        [id(10)]: { key: 'overview', body: paragraph(overview) },
        [id(11)]: { key: 'risks', body: [] },
      },
    });

    it('FR 하나 고침 · 하나 추가 → 변경 1 · 추가 1, 바뀐 칸과 앞뒤 값', () => {
      const before = doc(
        {
          [id(1)]: fr('a0', 'FR-01', '공고 저장', '저장한다'),
          [id(2)]: fr('a1', 'FR-02', '저장 취소', '취소한다'),
        },
        prd('개요'),
      );
      const after = doc(
        {
          [id(1)]: fr('a0', 'FR-01', '공고 저장', '로그인 뒤 저장한다'),
          [id(2)]: fr('a1', 'FR-02', '저장 취소', '취소한다'),
          [id(3)]: fr('a2', 'FR-03', '다시 열기', ''),
        },
        prd('개요'),
      );
      expect(compareVersions(before, after, 'prd')).toEqual([
        {
          itemKey: id(1),
          anchorKind: 'requirement',
          kind: 'updated',
          label: '공고 저장',
          code: 'FR-01',
          fields: [
            {
              key: 'detail',
              label: '상세 요구사항',
              before: '저장한다',
              after: '로그인 뒤 저장한다',
            },
          ],
        },
        {
          itemKey: id(3),
          anchorKind: 'requirement',
          kind: 'added',
          label: '다시 열기',
          code: 'FR-03',
          fields: [
            { key: 'code', label: 'ID', before: null, after: 'FR-03' },
            { key: 'title', label: '기능', before: null, after: '다시 열기' },
          ],
        },
      ]);
    });

    it('절 본문 · 리스크 표 행은 그 절의 변경이다', () => {
      const risk = (response: string) => ({
        pos: 'a0',
        type: 'prd_risk',
        risk: '네트워크 오류',
        response,
      });
      const before = doc({ [id(5)]: risk('다시 시도 안내') }, prd('개요'));
      const after = doc(
        { [id(5)]: risk('이전 상태 유지') },
        prd('개요와 일정'),
      );
      expect(compareVersions(before, after, 'prd')).toEqual([
        {
          itemKey: id(10),
          anchorKind: 'section',
          kind: 'updated',
          label: '개요',
          code: null,
          fields: [
            {
              key: 'body',
              label: '본문',
              before: '개요',
              after: '개요와 일정',
            },
          ],
        },
        {
          itemKey: id(11),
          anchorKind: 'section',
          kind: 'updated',
          label: '리스크 및 대응',
          code: null,
          fields: [
            {
              key: `row:${id(5)}`,
              label: '표 행',
              before: '네트워크 오류 · 다시 시도 안내',
              after: '네트워크 오류 · 이전 상태 유지',
            },
          ],
        },
      ]);
    });

    it('순서만 바뀐 FR은 변경이 아니라 이동이다', () => {
      const before = doc({ [id(1)]: fr('a0', 'FR-01', 'A', 'x') });
      const after = doc({ [id(1)]: fr('a5', 'FR-01', 'A', 'x') });
      expect(compareVersions(before, after, 'prd')).toEqual([
        {
          itemKey: id(1),
          anchorKind: 'requirement',
          kind: 'moved',
          label: 'A',
          code: 'FR-01',
          fields: [],
        },
      ]);
    });
  });

  it('IA: 항목 추가 · 이름 변경 · 삭제, 부모만 옮긴 것은 변경 아님', () => {
    const node = (pos: string, title: string, parent?: string) => ({
      pos,
      type: 'ia_node',
      kind: 'main_menu',
      title,
      ...(parent ? { parent } : {}),
    });
    const before = doc({
      [id(1)]: node('a0', '홈'),
      [id(2)]: node('a1', '공고'),
      [id(3)]: node('a2', '설정', id(1)),
    });
    const after = doc({
      [id(1)]: node('a0', '홈 화면'),
      [id(2)]: { ...node('a1', '공고'), deleted: true },
      [id(3)]: node('a2', '설정', id(2)),
      [id(4)]: node('a3', '저장 목록'),
    });
    expect(
      compareVersions(before, after, 'ia').map(({ itemKey, kind, fields }) => ({
        itemKey,
        kind,
        fields: fields.map((field) => field.key),
      })),
    ).toEqual([
      { itemKey: id(1), kind: 'updated', fields: ['title'] },
      { itemKey: id(2), kind: 'deleted', fields: ['kind', 'title'] },
      { itemKey: id(4), kind: 'added', fields: ['kind', 'title'] },
    ]);
  });

  it('정책: 정책 행만 비교하고 셀 칸 이름은 열 이름이다', () => {
    const table = id(20);
    const column = (title: string, role?: string) => ({
      pos: 'a0',
      type: 'policy_column',
      table,
      title,
      ...(role ? { role } : {}),
    });
    const items = (rule: string): Record<string, DocItem> => ({
      [table]: { pos: 'a0', type: 'policy_table', title: '저장 정책' },
      [id(21)]: column('정책 코드', 'code'),
      [id(22)]: column('정책명', 'name'),
      [id(23)]: column('규칙'),
      [id(1)]: {
        pos: 'a0',
        type: 'policy_row',
        table,
        [`cell:${id(21)}`]: 'POL-01',
        [`cell:${id(22)}`]: '저장 한도',
        [`cell:${id(23)}`]: rule,
      },
    });
    const before = doc(items('100개'));
    const after = doc({
      ...items('200개'),
      [id(23)]: column('규칙 설명'),
    });
    expect(compareVersions(before, after, 'policy')).toEqual([
      {
        itemKey: id(1),
        anchorKind: 'policy_row',
        kind: 'updated',
        label: '저장 한도',
        code: 'POL-01',
        fields: [
          {
            key: `cell:${id(23)}`,
            label: '규칙 설명',
            before: '100개',
            after: '200개',
          },
        ],
      },
    ]);
  });

  it('흐름: 단계만 비교하고 연결선 · 디자인 속성은 뺀다', () => {
    const step = (title: string, fill: string) => ({
      pos: 'a0',
      type: 'flow_step',
      flow: id(30),
      stepType: 'action',
      title,
      fill,
    });
    const before = doc({
      [id(1)]: step('저장 누름', 'default'),
      [id(2)]: { pos: 'a1', type: 'flow_edge', from: id(1), to: id(1) },
    });
    const after = doc({
      [id(1)]: step('저장 버튼 누름', 'blue'),
      [id(3)]: step('완료', 'default'),
    });
    expect(
      compareVersions(before, after, 'flow').map(
        ({ itemKey, kind, fields }) => ({
          itemKey,
          kind,
          fields: fields.map((field) => field.key),
        }),
      ),
    ).toEqual([
      { itemKey: id(1), kind: 'updated', fields: ['title'] },
      { itemKey: id(3), kind: 'added', fields: ['stepType', 'title'] },
    ]);
  });

  it('화면: 프레임은 화면, 이름 붙은 요소는 화면 요소이고 배치만 바뀐 것은 변경 아님', () => {
    const frame = (x: number) => ({
      pos: 'a0',
      type: 'frame',
      name: '공고 상세',
      screenId: 'S-01',
      x,
      y: 0,
      width: 375,
      height: 812,
    });
    const button = (text: string) => ({
      pos: 'a1',
      type: 'text',
      parent: id(1),
      name: '저장 버튼',
      text,
    });
    const before = doc({ [id(1)]: frame(0), [id(2)]: button('저장') });
    const after = doc({ [id(1)]: frame(400), [id(2)]: button('보관') });
    expect(compareVersions(before, after, 'screens')).toEqual([
      {
        itemKey: id(2),
        anchorKind: 'screen_element',
        kind: 'updated',
        label: '저장 버튼',
        code: null,
        fields: [
          { key: 'text', label: '텍스트', before: '저장', after: '보관' },
        ],
      },
    ]);
    expect(
      compareVersions(before, doc({ [id(2)]: button('저장') }), 'screens'),
    ).toEqual([
      expect.objectContaining({
        itemKey: id(1),
        anchorKind: 'screen',
        kind: 'deleted',
        code: 'S-01',
      }),
    ]);
  });

  it('지웠다 되살린 항목은 추가이고, 같은 상태끼리는 바뀐 곳이 없다', () => {
    const node = { pos: 'a0', type: 'ia_node', kind: 'service', title: '앱' };
    const removed = doc({ [id(1)]: { ...node, deleted: true } });
    const live = doc({ [id(1)]: node });
    expect(compareVersions(removed, live, 'ia')).toEqual([
      expect.objectContaining({ itemKey: id(1), kind: 'added' }),
    ]);
    expect(compareVersions(live, live, 'ia')).toEqual([]);
  });
});
