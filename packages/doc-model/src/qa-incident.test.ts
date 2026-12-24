import {
  type PrdNode,
  QA_INCIDENT_INFO,
  QA_INCIDENT_PLACEHOLDER,
  QA_INCIDENT_SECTIONS,
  QaIncidentContent,
  QaIncidentType,
} from '@polaris/schema';
import { describe, expect, it } from 'vitest';
import * as Y from 'yjs';
import { qaIncidentJson, seedQaIncident } from './qa-incident.ts';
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
      const visit = (nodes: readonly PrdNode[]) => {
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

  it('저장한 상태에서 다시 읽어도 굵은 글자와 표가 그대로다', () => {
    const doc = seeded('report');
    const restored = new Y.Doc();
    Y.applyUpdate(restored, Y.encodeStateAsUpdate(doc));
    const content = contentOf(restored, 'report');
    expect(content).toEqual(contentOf(doc, 'report'));
    expect(content.sections[0]?.body).toMatchObject([
      {
        type: 'bullet_list',
        content: [
          {
            type: 'list_item',
            content: [
              {
                type: 'paragraph',
                attrs: {
                  placeholder: '언제, 무엇이, 얼마나 멈췄는지와 핵심 원인',
                },
                content: [
                  { text: '한 줄 요약:', marks: { strong: {} } },
                  { text: ' ' },
                ],
              },
            ],
          },
          {},
          {},
        ],
      },
    ]);
    expect(content.sections[1]?.body[0]).toMatchObject({ type: 'table' });
    expect(selectSchemaVersion(restored)).toBe(1);
  });

  it('이미 내용이 있으면 다시 채우지 않는다', () => {
    const doc = seeded('report');
    const before = contentOf(doc, 'report');
    expect(seedQaIncident(doc, { type: 'report', info: {} })).toBe(false);
    expect(contentOf(doc, 'report')).toEqual(before);
  });
});
