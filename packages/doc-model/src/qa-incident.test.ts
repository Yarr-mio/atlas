import {
  PrdNodeType,
  QA_INCIDENT_BUG_LIMIT,
  QA_INCIDENT_FIELD_NODE,
  QA_INCIDENT_INFO,
  QA_INCIDENT_INFO_MAX,
  QA_INCIDENT_PLACEHOLDER,
  QA_INCIDENT_SECTIONS,
  QaIncidentContent,
  qaIncidentFieldText,
  type QaIncidentNode,
  QaIncidentSectionKey,
  QaIncidentType,
} from '@polaris/schema';
import { describe, expect, it } from 'vitest';
import * as Y from 'yjs';
import {
  addQaIncidentBug,
  addQaIncidentLink,
  checkQaIncident,
  qaIncidentJson,
  qaIncidentSectionBody,
  removeQaIncidentBug,
  removeQaIncidentLink,
  seedQaIncident,
  selectQaIncidentBugs,
  selectQaIncidentInfo,
  selectQaIncidentLinks,
  selectQaIncidentSections,
  setQaIncidentInfo,
  toggleQaIncidentChoice,
} from './qa-incident.ts';
import { selectSchemaVersion } from './selectors.ts';

function seeded(type: QaIncidentType, info = {}): Y.Doc {
  const doc = new Y.Doc();
  seedQaIncident(doc, { type, info });
  return doc;
}

function contentOf(doc: Y.Doc, type: QaIncidentType): QaIncidentContent {
  return QaIncidentContent.parse(qaIncidentJson(doc, type));
}

describe('장애 리포트 문서 모델', () => {
  it.each(QaIncidentType.options)(
    '%s 템플릿은 그 타입의 문서 정보와 절을 순서대로 채운다',
    (type) => {
      const content = contentOf(seeded(type), type);
      expect(Object.keys(content.info).sort()).toEqual(
        QA_INCIDENT_INFO[type].map((field) => field.key).sort(),
      );
      expect(content.sections.map((section) => section.key)).toEqual(
        QA_INCIDENT_SECTIONS[type].map((section) => section.key),
      );
      for (const section of content.sections) {
        expect(section.body).not.toEqual([]);
      }
    },
  );

  it.each(QaIncidentType.options)(
    '%s 템플릿의 안내와 예시는 글자가 아니라 placeholder로만 있다',
    (type) => {
      const { sections } = contentOf(seeded(type), type);
      const written: string[] = [];
      const hints: unknown[] = [];
      const visit = (nodes: readonly QaIncidentNode[]) => {
        for (const node of nodes) {
          if ('text' in node) {
            written.push(node.text);
          } else if ('content' in node) {
            hints.push(node.attrs?.[QA_INCIDENT_PLACEHOLDER]);
            visit(node.content);
          }
        }
      };
      sections.forEach((section) => visit(section.body));
      expect(written.join('\n')).not.toMatch(
        /예:|OOO|YYYY|HH:MM|#\d|\p{Extended_Pictographic}/u,
      );
      expect(hints).toContain('YYYY-MM-DD');
    },
  );

  it('서버가 준 문서 정보만 채우고 나머지는 비운다', () => {
    const doc = seeded('report', { doc_number: 'INC-3' });
    expect(contentOf(doc, 'report').info).toMatchObject({
      doc_number: 'INC-3',
      period: '',
      grade: '',
    });
  });

  it('저장한 상태에서 다시 읽어도 소제목과 표가 그대로다', () => {
    const doc = seeded('report');
    const restored = new Y.Doc();
    Y.applyUpdate(restored, Y.encodeStateAsUpdate(doc));
    const content = contentOf(restored, 'report');
    expect(content).toEqual(contentOf(doc, 'report'));
    expect(content.sections[0]?.body.slice(0, 2)).toMatchObject([
      {
        type: 'heading',
        attrs: { level: 4 },
        content: [{ text: '한 줄 요약' }],
      },
      {
        type: 'paragraph',
        attrs: { placeholder: '언제, 무엇이, 얼마나 멈췄는지와 핵심 원인' },
      },
    ]);
    expect(content.sections[1]?.body[0]).toMatchObject({ type: 'table' });
    expect(selectSchemaVersion(restored)).toBe(1);
  });

  it.each(QaIncidentType.options)(
    '%s 템플릿에는 글머리 목록이 없고 5 Whys는 표다',
    (type) => {
      const { sections } = contentOf(seeded(type), type);
      expect(JSON.stringify(sections)).not.toContain('bullet_list');
      const cause = sections.find(
        ({ key }) => key === QaIncidentSectionKey.enum.cause,
      );
      const tables = cause?.body.filter(
        (node) => node.type === PrdNodeType.enum.table,
      );
      expect(tables).toHaveLength(1);
      expect(JSON.stringify(tables)).toContain('Why 3');
    },
  );

  it('이미 내용이 있으면 다시 채우지 않는다', () => {
    const doc = seeded('report');
    const before = contentOf(doc, 'report');
    expect(seedQaIncident(doc, { type: 'report', info: {} })).toBe(false);
    expect(contentOf(doc, 'report')).toEqual(before);
  });
});

/** 첫 절 본문 끝에 칸 하나를 든 문단 추가 */
function appendField(doc: Y.Doc, attrs: Record<string, string>): void {
  const [section] = selectQaIncidentSections(doc, 'report');
  const body = section && qaIncidentSectionBody(doc, section.id);
  const paragraph = new Y.XmlElement('paragraph');
  const field = new Y.XmlElement(QA_INCIDENT_FIELD_NODE);
  Object.entries(attrs).forEach(([name, value]) =>
    field.setAttribute(name, value),
  );
  paragraph.insert(0, [new Y.XmlText('담당 '), field, new Y.XmlText(' 확인')]);
  body?.insert(body.length, [paragraph]);
}

describe('장애 리포트 편집 명령', () => {
  const toggle = (
    doc: Y.Doc,
    key: 'grade' | 'status' | 'channel' | 'system',
    choice: string,
  ) => toggleQaIncidentChoice(doc, { type: 'report', key, choice });

  it('문서 정보 한 칸만 고친다', () => {
    const doc = seeded('report', { doc_number: 'INC-3' });
    expect(setQaIncidentInfo(doc, 'system', '결제')).toBe(true);
    expect(selectQaIncidentInfo(doc)).toMatchObject({
      doc_number: 'INC-3',
      system: '결제',
      period: '',
    });
    expect(setQaIncidentInfo(new Y.Doc(), 'system', '결제')).toBe(false);
  });

  it('장애 등급과 처리 상태는 하나만 고르고 다시 누르면 해제한다', () => {
    const doc = seeded('report');
    toggle(doc, 'grade', 'grade_1');
    toggle(doc, 'grade', 'grade_3');
    toggle(doc, 'status', 'workaround');
    expect(selectQaIncidentInfo(doc)).toMatchObject({
      grade: 'grade_3',
      status: 'workaround',
    });
    toggle(doc, 'grade', 'grade_3');
    expect(selectQaIncidentInfo(doc).grade).toBe('');
  });

  it('감지 채널은 여러 개를 고르고 보기 순서로 저장한다', () => {
    const doc = seeded('report');
    toggle(doc, 'channel', 'internal');
    toggle(doc, 'channel', 'monitoring');
    expect(selectQaIncidentInfo(doc).channel).toBe('monitoring,internal');
    toggle(doc, 'channel', 'monitoring');
    expect(selectQaIncidentInfo(doc).channel).toBe('internal');
  });

  it('없는 보기와 체크박스가 아닌 칸은 바꾸지 않는다', () => {
    const doc = seeded('report');
    expect(toggle(doc, 'grade', 'resolved')).toBe(false);
    expect(toggle(doc, 'system', 'grade_1')).toBe(false);
    expect(selectQaIncidentInfo(doc)).toMatchObject({ grade: '', system: '' });
  });
});

describe('장애 리포트 연결', () => {
  const branch = (devBranchId: string, label: string) => ({
    link: { kind: 'branch' as const, devBranchId },
    label,
  });
  const FIRST = branch('0193f6b0-0000-7000-8000-0000000000b1', 'feat/a');
  const SECOND = branch('0193f6b0-0000-7000-8000-0000000000b2', 'feat/b');

  it('같은 대상은 한 번만 더하고 뺄 수 있다', () => {
    const doc = seeded('retrospective');
    expect(addQaIncidentLink(doc, SECOND)).toBe(true);
    expect(addQaIncidentLink(doc, FIRST)).toBe(true);
    expect(addQaIncidentLink(doc, FIRST)).toBe(false);
    expect(contentOf(doc, 'retrospective').links).toEqual([FIRST, SECOND]);
    removeQaIncidentLink(doc, FIRST.link);
    expect(selectQaIncidentLinks(doc)).toEqual([SECOND]);
  });

  it('두 사람이 동시에 더한 연결이 모두 남는다', () => {
    const left = seeded('retrospective');
    const right = new Y.Doc();
    Y.applyUpdate(right, Y.encodeStateAsUpdate(left));
    addQaIncidentLink(left, FIRST);
    addQaIncidentLink(right, SECOND);
    Y.applyUpdate(left, Y.encodeStateAsUpdate(right));
    expect(selectQaIncidentLinks(left)).toEqual([FIRST, SECOND]);
  });
});

describe('장애 리포트의 버그 리포트 연결', () => {
  const bug = (seq: number) => ({
    bugId: `0193f6b0-0000-7000-8000-${String(seq).padStart(12, '0')}`,
    seq,
    title: `버그 ${seq}`,
  });

  it.each(QaIncidentType.options)(
    '%s에 번호 순으로 저장하고 같은 리포트는 한 번만 더한다',
    (type) => {
      const doc = seeded(type);
      expect(addQaIncidentBug(doc, bug(12))).toBe(true);
      expect(addQaIncidentBug(doc, bug(3))).toBe(true);
      expect(addQaIncidentBug(doc, bug(3))).toBe(false);
      expect(contentOf(doc, type).bugs).toEqual([bug(3), bug(12)]);
      removeQaIncidentBug(doc, bug(3).bugId);
      expect(selectQaIncidentBugs(doc)).toEqual([bug(12)]);
    },
  );

  it('상한을 넘으면 더하지 않는다', () => {
    const doc = seeded('report');
    for (let seq = 1; seq <= QA_INCIDENT_BUG_LIMIT; seq += 1) {
      addQaIncidentBug(doc, bug(seq));
    }
    expect(addQaIncidentBug(doc, bug(QA_INCIDENT_BUG_LIMIT + 1))).toBe(false);
    expect(selectQaIncidentBugs(doc)).toHaveLength(QA_INCIDENT_BUG_LIMIT);
  });

  it('두 사람이 동시에 더한 연결이 모두 남는다', () => {
    const left = seeded('report');
    const right = new Y.Doc();
    Y.applyUpdate(right, Y.encodeStateAsUpdate(left));
    addQaIncidentBug(left, bug(1));
    addQaIncidentBug(right, bug(2));
    Y.applyUpdate(left, Y.encodeStateAsUpdate(right));
    expect(selectQaIncidentBugs(left)).toEqual([bug(1), bug(2)]);
  });
});

describe('장애 리포트 저장 검증', () => {
  it.each(QaIncidentType.options)('%s 템플릿은 통과한다', (type) => {
    expect(checkQaIncident(seeded(type), type).ok).toBe(true);
  });

  it('글 사이의 칸을 순서대로 읽는다', () => {
    const doc = seeded('report');
    appendField(doc, { kind: 'person', value: 'user-1', label: '하늘' });
    const check = checkQaIncident(doc, 'report');
    expect(check.ok && check.content.sections[0]?.body.at(-1)).toMatchObject({
      type: 'paragraph',
      content: [
        { text: '담당 ' },
        {
          type: QA_INCIDENT_FIELD_NODE,
          attrs: { kind: 'person', value: 'user-1', label: '하늘' },
        },
        { text: ' 확인' },
      ],
    });
  });

  it('모르는 칸 종류, 너무 긴 문서 정보, 빈 문서는 거절한다', () => {
    const unknown = seeded('report');
    appendField(unknown, { kind: 'page', value: '' });
    const long = seeded('report');
    setQaIncidentInfo(long, 'system', '가'.repeat(QA_INCIDENT_INFO_MAX + 1));
    for (const doc of [unknown, long, new Y.Doc()]) {
      expect(checkQaIncident(doc, 'report').ok).toBe(false);
    }
  });
});

describe('장애 리포트 칸에 보일 글', () => {
  it.each([
    [{ kind: 'status', value: 'in_progress' }, '진행 중'],
    [{ kind: 'select', value: 'edge' }, 'Edge'],
    [{ kind: 'select', value: '긴급 배포' }, '긴급 배포'],
    [{ kind: 'person', value: 'user-1', label: '하늘' }, '하늘'],
    [{ kind: 'person', value: '' }, ''],
    [{ kind: 'date', value: '2026-12-25' }, '2026-12-25'],
  ] as const)('%o', (attrs, text) => {
    expect(qaIncidentFieldText(attrs)).toBe(text);
  });
});
