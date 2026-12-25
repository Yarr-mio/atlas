import {
  QA_INCIDENT_FIELD_NODE,
  QA_INCIDENT_SECTIONS,
  QA_INCIDENT_TEMPLATE,
  type QaIncidentDetail,
  QaIncidentType,
} from '@polaris/schema';
import { describe, expect, it } from 'vitest';
import { incidentExportDoc } from '@/features/qa/lib/incident-export';
import { ExportBlockType } from '@/shared/export';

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
      bugs: [],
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
    expect(text).toContain('"2등급(주요 기능)"');
    expect(text).toContain('1. 요약 및 영향 범위');
  });

  it('체크박스 칸은 고른 보기만 넣고 고르지 않으면 비운다', () => {
    const item = detail('report');
    item.content.info = { channel: 'monitoring,customer', status: 'resolved' };
    const [info] = incidentExportDoc(item).blocks;
    const rows = info?.type === ExportBlockType.Table ? info.rows : [];
    const valueOf = (label: string) =>
      rows.find(({ cells }) => JSON.stringify(cells[0]).includes(label))
        ?.cells[1];
    const written = (...runs: { text: string }[]) => [
      { type: ExportBlockType.Paragraph, runs },
    ];
    expect(valueOf('감지 채널')).toEqual(
      written({ text: '모니터링 알람, 고객 문의' }),
    );
    expect(valueOf('처리 상태')).toEqual(written({ text: '해결' }));
    expect(valueOf('장애 등급')).toEqual(written());
  });

  it('담당자 멘션은 이름만 넣는다', () => {
    const item = detail('report');
    const id = '0193f6b0-0000-7000-8000-000000000001';
    item.content.info = {
      assignee: `@[하늘](mention:${id}) @[민석](mention:${id}) `,
      approval: '예전 결재 글',
    };
    const text = JSON.stringify(incidentExportDoc(item).blocks[0]);
    expect(text).toContain('"하늘 민석"');
    expect(text).not.toContain('예전 결재 글');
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
    expect(text).toContain('"민석 참고, feat/login"');
  });

  it.each(QaIncidentType.options)(
    '%s의 관련 버그 리포트는 한 줄에 하나씩 번호와 제목으로 넣는다',
    (type) => {
      const item = detail(type);
      item.content.bugs = [
        {
          bugId: '0193f6b0-0000-7000-8000-0000000000b3',
          seq: 3,
          title: '동의 풀림',
        },
        {
          bugId: '0193f6b0-0000-7000-8000-0000000000b4',
          seq: 12,
          title: '결제 지연',
        },
      ];
      const [info] = incidentExportDoc(item).blocks;
      expect(
        info?.type === ExportBlockType.Table && info.rows.at(-1)?.cells,
      ).toEqual([
        [
          {
            type: 'paragraph',
            runs: [{ text: '관련 버그 리포트', bold: true }],
          },
        ],
        [
          {
            type: 'paragraph',
            runs: [{ text: 'BUG-3 동의 풀림\nBUG-12 결제 지연' }],
          },
        ],
      ]);
    },
  );

  it.each(QaIncidentType.options)(
    '%s의 회색 안내는 파일에 들어가지 않는다',
    (type) => {
      const text = JSON.stringify(incidentExportDoc(detail(type)).blocks);
      expect(text).not.toMatch(/예:|OOO|YYYY|HH:MM|placeholder/);
    },
  );
});
