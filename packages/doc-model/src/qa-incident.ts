import {
  QA_INCIDENT_INFO,
  QA_INCIDENT_SECTIONS,
  QA_INCIDENT_TEMPLATE,
  type QaIncidentInfo,
  type QaIncidentType,
} from '@polaris/schema';
import * as Y from 'yjs';
import { fragmentOfBlocks } from './block-xml.ts';
import { prdBodyJson } from './prd.ts';
import { ensureSchemaVersion } from './structure.ts';

/** 장애 리포트 공유 타입, PRD와 같은 문서 정보와 절 구조 */
export const QA_INCIDENT_SHARE = 'incident';

const IncidentKey = {
  Info: 'info',
  Sections: 'sections',
} as const;

const SectionKey = {
  Key: 'key',
  Body: 'body',
} as const;

type SectionMap = Y.Map<string | Y.XmlFragment>;
type IncidentMap = Y.Map<Y.Map<string> | Y.Map<SectionMap>>;

function incidentOf(doc: Y.Doc): IncidentMap {
  return doc.getMap(QA_INCIDENT_SHARE);
}

function bodyJson(value: unknown): unknown {
  return value instanceof Y.XmlFragment ? prdBodyJson(value) : [];
}

export interface SeedQaIncidentInput {
  readonly type: QaIncidentType;
  /** 서버가 아는 문서 정보, 나머지 칸은 빈 글 */
  readonly info: QaIncidentInfo;
}

/** 타입별 템플릿으로 처음 내용 채움, 이미 있으면 그대로 둠 */
export function seedQaIncident(
  doc: Y.Doc,
  { type, info }: SeedQaIncidentInput,
  origin?: unknown,
  newId: () => string = () => crypto.randomUUID(),
): boolean {
  const incident = incidentOf(doc);
  if (incident.has(IncidentKey.Sections)) {
    return false;
  }
  const template = QA_INCIDENT_TEMPLATE[type];
  ensureSchemaVersion(doc, origin);
  doc.transact(() => {
    const values = new Y.Map<string>();
    const sections = new Y.Map<SectionMap>();
    incident.set(IncidentKey.Info, values);
    incident.set(IncidentKey.Sections, sections);
    for (const { key } of QA_INCIDENT_INFO[type]) {
      values.set(key, info[key] ?? '');
    }
    for (const { key } of QA_INCIDENT_SECTIONS[type]) {
      const section: SectionMap = new Y.Map();
      sections.set(newId(), section);
      section.set(SectionKey.Key, key);
      section.set(SectionKey.Body, fragmentOfBlocks(template[key] ?? []));
    }
  }, origin);
  return true;
}

/** Y.Doc 내용을 화면 응답 모양으로 읽음, 절은 번호 순, Zod 검증 전 */
export function qaIncidentJson(doc: Y.Doc, type: QaIncidentType): unknown {
  const incident = incidentOf(doc);
  const info = incident.get(IncidentKey.Info) as Y.Map<string> | undefined;
  const sections = incident.get(IncidentKey.Sections) as
    Y.Map<SectionMap> | undefined;
  const entries = [...(sections?.entries() ?? [])];
  return {
    info: info?.toJSON() ?? {},
    sections: QA_INCIDENT_SECTIONS[type].flatMap(({ key }) =>
      entries
        .filter(([, section]) => section.get(SectionKey.Key) === key)
        .map(([id, section]) => ({
          id,
          key,
          body: bodyJson(section.get(SectionKey.Body)),
        })),
    ),
  };
}
