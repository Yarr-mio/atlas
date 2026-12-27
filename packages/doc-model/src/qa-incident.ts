import {
  QA_INCIDENT_BUG_LIMIT,
  QA_INCIDENT_INFO,
  QA_INCIDENT_SECTIONS,
  QA_INCIDENT_TEMPLATE,
  type QaIncidentBug,
  QaIncidentContent,
  type QaIncidentInfo,
  type QaIncidentInfoKey,
  type QaIncidentLink,
  type QaIncidentSectionKey,
  type QaIncidentType,
  QA_TC_ROW_LINK_LIMIT,
  qaTcRowLinkKey,
  toggledQaIncidentChoice,
} from '@polaris/schema';
import * as Y from 'yjs';
import { fragmentOfBlocks } from './block-xml.ts';
import { prdBodyJson } from './prd.ts';
import { ensureSchemaVersion } from './structure.ts';

/** 장애 리포트 공유 타입, PRD와 같은 문서 정보와 절 구조 */
export const QA_INCIDENT_SHARE = 'incident';

/** 연결 공유 타입, 대상마다 키가 따로라 두 사람이 동시에 더해도 모두 남음 */
const QA_INCIDENT_LINKS_SHARE = 'incident_links';

/** 버그 리포트 연결 공유 타입, 키는 리포트 ID */
const QA_INCIDENT_BUGS_SHARE = 'incident_bugs';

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

function infoOf(doc: Y.Doc): Y.Map<string> | undefined {
  return incidentOf(doc).get(IncidentKey.Info) as Y.Map<string> | undefined;
}

function sectionsOf(doc: Y.Doc): Y.Map<SectionMap> | undefined {
  return incidentOf(doc).get(IncidentKey.Sections) as
    Y.Map<SectionMap> | undefined;
}

function linksOf(doc: Y.Doc): Y.Map<QaIncidentLink> {
  return doc.getMap(QA_INCIDENT_LINKS_SHARE);
}

function bugsOf(doc: Y.Doc): Y.Map<QaIncidentBug> {
  return doc.getMap(QA_INCIDENT_BUGS_SHARE);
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

export interface QaIncidentSectionView {
  readonly id: string;
  readonly key: QaIncidentSectionKey;
}

/** 타입의 절 순서대로 읽은 절 목록, 본문은 qaIncidentSectionBody로 읽음 */
export function selectQaIncidentSections(
  doc: Y.Doc,
  type: QaIncidentType,
): QaIncidentSectionView[] {
  const entries = [...(sectionsOf(doc)?.entries() ?? [])];
  return QA_INCIDENT_SECTIONS[type].flatMap(({ key }) =>
    entries
      .filter(([, section]) => section.get(SectionKey.Key) === key)
      .map(([id]) => ({ id, key })),
  );
}

export function selectQaIncidentInfo(doc: Y.Doc): QaIncidentInfo {
  return infoOf(doc)?.toJSON() ?? {};
}

/** 절 본문, 편집 엔진(y-prosemirror)이 붙는 조각 */
export function qaIncidentSectionBody(
  doc: Y.Doc,
  sectionId: string,
): Y.XmlFragment | undefined {
  const body = sectionsOf(doc)?.get(sectionId)?.get(SectionKey.Body);
  return body instanceof Y.XmlFragment ? body : undefined;
}

/** 문서 정보 한 칸 수정 */
export function setQaIncidentInfo(
  doc: Y.Doc,
  key: QaIncidentInfoKey,
  value: string,
  origin?: unknown,
): boolean {
  const info = infoOf(doc);
  if (!info) {
    return false;
  }
  doc.transact(() => info.set(key, value), origin);
  return true;
}

/** 연결 목록, 사람마다 순서가 같도록 키 순 */
export function selectQaIncidentLinks(doc: Y.Doc): QaIncidentLink[] {
  return [...linksOf(doc).entries()]
    .sort(([a], [b]) => (a < b ? -1 : 1))
    .map(([, link]) => link);
}

/** 연결 추가, 이미 있거나 상한이면 그대로 둠 */
export function addQaIncidentLink(
  doc: Y.Doc,
  added: QaIncidentLink,
  origin?: unknown,
): boolean {
  const links = linksOf(doc);
  const key = qaTcRowLinkKey(added.link);
  if (links.has(key) || links.size >= QA_TC_ROW_LINK_LIMIT) {
    return false;
  }
  doc.transact(() => links.set(key, added), origin);
  return true;
}

export function removeQaIncidentLink(
  doc: Y.Doc,
  link: QaIncidentLink['link'],
  origin?: unknown,
): void {
  doc.transact(() => linksOf(doc).delete(qaTcRowLinkKey(link)), origin);
}

/** 연결한 버그 리포트, 번호 순 */
export function selectQaIncidentBugs(doc: Y.Doc): QaIncidentBug[] {
  return [...bugsOf(doc).values()].sort((a, b) => a.seq - b.seq);
}

/** 버그 리포트 연결, 이미 있거나 상한이면 그대로 둠 */
export function addQaIncidentBug(
  doc: Y.Doc,
  added: QaIncidentBug,
  origin?: unknown,
): boolean {
  const bugs = bugsOf(doc);
  if (bugs.has(added.bugId) || bugs.size >= QA_INCIDENT_BUG_LIMIT) {
    return false;
  }
  doc.transact(() => bugs.set(added.bugId, added), origin);
  return true;
}

export function removeQaIncidentBug(
  doc: Y.Doc,
  bugId: string,
  origin?: unknown,
): void {
  doc.transact(() => bugsOf(doc).delete(bugId), origin);
}

export interface QaIncidentChoicePick {
  readonly type: QaIncidentType;
  readonly key: QaIncidentInfoKey;
  /** 누른 보기 key */
  readonly choice: string;
}

/** 체크박스 칸의 보기 선택과 해제 */
export function toggleQaIncidentChoice(
  doc: Y.Doc,
  { type, key, choice }: QaIncidentChoicePick,
  origin?: unknown,
): boolean {
  const field = QA_INCIDENT_INFO[type].find((item) => item.key === key);
  if (!field?.choices?.some((item) => item.key === choice)) {
    return false;
  }
  const value = toggledQaIncidentChoice(field, infoOf(doc)?.get(key), choice);
  return setQaIncidentInfo(doc, key, value, origin);
}

/** Y.Doc 내용을 화면 응답 모양으로 읽음, 절은 번호 순, Zod 검증 전 */
export function qaIncidentJson(doc: Y.Doc, type: QaIncidentType): unknown {
  return {
    info: selectQaIncidentInfo(doc),
    links: selectQaIncidentLinks(doc),
    bugs: selectQaIncidentBugs(doc),
    sections: selectQaIncidentSections(doc, type).map(({ id, key }) => ({
      id,
      key,
      body: bodyJson(sectionsOf(doc)?.get(id)?.get(SectionKey.Body)),
    })),
  };
}

export type QaIncidentCheck =
  | { readonly ok: true; readonly content: QaIncidentContent }
  | { readonly ok: false; readonly paths: string[] };

/** 저장 전 검증, 타입의 절이 하나라도 없으면 실패 */
export function checkQaIncident(
  doc: Y.Doc,
  type: QaIncidentType,
): QaIncidentCheck {
  const parsed = QaIncidentContent.safeParse(qaIncidentJson(doc, type));
  if (!parsed.success) {
    return {
      ok: false,
      paths: parsed.error.issues.map((issue) => issue.path.join('.')),
    };
  }
  const present = new Set(parsed.data.sections.map(({ key }) => key));
  const missing = QA_INCIDENT_SECTIONS[type].filter(
    ({ key }) => !present.has(key),
  );
  return missing.length === 0
    ? { ok: true, content: parsed.data }
    : { ok: false, paths: missing.map(({ key }) => `sections.${key}`) };
}
