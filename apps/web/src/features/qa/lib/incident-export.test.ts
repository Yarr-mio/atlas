import {
  QA_INCIDENT_FIELD_NODE,
  QA_INCIDENT_SECTIONS,
  QA_INCIDENT_TEMPLATE,
  type QaIncidentDetail,
  QaIncidentType,
} from '@polaris/schema';
import { describe, expect, it } from 'vitest';
import { incidentExportDoc } from '@/features/qa/lib/incident-export';

function detail(type: QaIncidentType): QaIncidentDetail {
  return {
    id: '0193f6b0-0000-7000-8000-0000000000e1',
    seq: 1,
    key: 'INC-1',
    type,
    title: '로그인 중단',
    createdBy: { userId: '0193f6b0-0000-7000-8000-000000000001', name: '하늘' },
    createdAt: '2026-12-25T00:00:00.000Z',
    updatedAt: '2026-12-25T00:00:00.000Z',
    content: {
      info: { doc_number: 'INC-1', grade: 'grade_2' },
      links: [],
      sections: QA_INCIDENT_SECTIONS[type].map(({ key }, index) => ({
        id: `0193f6b0-0000-7000-8000-0000000000f${index}`,
        key,
        body: [...(QA_INCIDENT_TEMPLATE[type][key] ?? [])],
      })),
    },
  };
}

describe('장애 리포트 내보내기', () => {
  it('제목, 작성자, 고른 체크 칸, 번호 붙은 절을 담는다', () => {
    const doc = incidentExportDoc(detail('report'));
    expect(doc.title).toBe('[장애 보고서] 로그인 중단');
    expect(doc.subtitle).toBe('INC-1 / 작성자 하늘');
    const text = JSON.stringify(doc.blocks);
    expect(text).toContain('[ ] 1등급(전체 중단)   [x] 2등급(주요 기능)');
    expect(text).toContain('1. 요약 및 영향 범위');
  });

  it('본문의 칸은 보이는 글로 넣고 고르지 않은 칸은 뺀다', () => {
    const item = detail('report');
    const [first] = item.content.sections;
    first?.body.push({
      type: 'paragraph',
      content: [
        { type: 'text', text: '담당 ' },
        {
          type: QA_INCIDENT_FIELD_NODE,
          attrs: { kind: 'person', value: 'user-1', label: '민석' },
        },
        {
          type: QA_INCIDENT_FIELD_NODE,
          attrs: { kind: 'status', value: 'in_progress' },
        },
        {
          type: QA_INCIDENT_FIELD_NODE,
          attrs: { kind: 'date', value: '' },
        },
      ],
    });
    expect(incidentExportDoc(item).blocks).toContainEqual({
      type: 'paragraph',
      runs: [{ text: '담당 ' }, { text: '민석' }, { text: '진행 중' }],
    });
  });

  it('문서 정보의 멘션과 연결은 이름으로 넣는다', () => {
    const item = detail('retrospective');
    const id = '0193f6b0-0000-7000-8000-000000000001';
    item.content.info = {
      held_on: '2026-12-25 14:00 / ',
      related: `@[민석](mention:${id}) 참고`,
    };
    item.content.links = [
      { link: { kind: 'branch', devBranchId: id }, label: 'feat/login' },
    ];
    const text = JSON.stringify(incidentExportDoc(item).blocks[0]);
    expect(text).toContain('"2026-12-25 14:00"');
    expect(text).toContain('"@민석 참고, feat/login"');
  });

  it.each(QaIncidentType.options)(
    '%s의 회색 안내는 파일에 들어가지 않는다',
    (type) => {
      const text = JSON.stringify(incidentExportDoc(detail(type)).blocks);
      expect(text).not.toMatch(/예:|OOO|YYYY|HH:MM|placeholder/);
    },
  );
});
