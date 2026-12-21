import {
  PRD_IMAGE_NODE,
  PRD_INFO_FIELDS,
  PRD_SCOPE_SUBHEADINGS,
  PRD_SECTION_KEYS,
  PRD_SECTIONS,
  type PrdContent,
  type PrdInfo,
  type PrdInfoField,
  type PrdNode,
  PrdNodeType,
  PrdSectionKey,
} from '@polaris/schema';
import * as Y from 'yjs';

/** PRD 공유 타입(저장 노트 "문서 타입별 데이터 위치" PRD 행): 문서 정보 · 절 본문 */
export const PRD_SHARE = 'prd';

const PrdKey = {
  Info: 'info',
  Sections: 'sections',
} as const;

const SectionKey = {
  Key: 'key',
  Body: 'body',
} as const;

type SectionMap = Y.Map<string | Y.XmlFragment>;
type InfoMap = Y.Map<string>;

function prdOf(doc: Y.Doc): Y.Map<InfoMap | Y.Map<SectionMap>> {
  return doc.getMap(PRD_SHARE);
}

function infoOf(doc: Y.Doc): Y.Map<string> | undefined {
  return prdOf(doc).get(PrdKey.Info) as InfoMap | undefined;
}

function sectionsOf(doc: Y.Doc): Y.Map<SectionMap> | undefined {
  return prdOf(doc).get(PrdKey.Sections) as Y.Map<SectionMap> | undefined;
}

/** 소제목 수준: 편집기 제목 1~4 중 가장 작은 제목 4 */
const SUBHEADING_LEVEL = 4;

/** y-prosemirror 모양의 블록: 소제목 = heading(level) + 글자, 빈 줄 = 빈 paragraph */
function subheading(text: string): Y.XmlElement {
  const element = new Y.XmlElement(PrdNodeType.enum.heading);
  // y-prosemirror는 level을 숫자로 둔다. Yjs 타입은 조각에 넣을 요소의 속성을 글자로만 받는다
  element.setAttribute('level', SUBHEADING_LEVEL as unknown as string);
  element.insert(0, [new Y.XmlText(text)]);
  return element;
}

function emptyParagraph(): Y.XmlElement {
  return new Y.XmlElement(PrdNodeType.enum.paragraph);
}

/** 절의 처음 본문. 5절 범위만 `포함 범위` · `제외 범위` 소제목과 빈 줄을 둔다(PRD-4 · W4-D8) */
function initialBody(key: PrdSectionKey): Y.XmlFragment {
  const body = new Y.XmlFragment();
  if (key === PrdSectionKey.enum.scope) {
    body.insert(
      0,
      PRD_SCOPE_SUBHEADINGS.flatMap((title) => [
        subheading(title),
        emptyParagraph(),
      ]),
    );
  }
  return body;
}

/** 이 Y.Doc에 PRD 내용이 있는지(다른 문서 종류는 없다) */
export function hasPrd(doc: Y.Doc): boolean {
  return doc.share.has(PRD_SHARE) && sectionsOf(doc) !== undefined;
}

/**
 * 빈 PRD 틀(C21): 문서 정보 8칸 + 14개 절(5절은 소제목 두 개). 서버가 처음 불러올 때 한 번 부른다(R-6: 처음 열 때).
 * 절 ID는 이때 정해져 anchor 키로 남는다. 이미 있으면 아무것도 하지 않는다
 */
export function seedPrd(
  doc: Y.Doc,
  initial: PrdInfo,
  origin?: unknown,
  newId: () => string = () => crypto.randomUUID(),
): boolean {
  if (hasPrd(doc)) {
    return false;
  }
  doc.transact(() => {
    const info: InfoMap = new Y.Map();
    const sections = new Y.Map<SectionMap>();
    const prd = prdOf(doc);
    prd.set(PrdKey.Info, info);
    prd.set(PrdKey.Sections, sections);
    for (const field of PRD_INFO_FIELDS) {
      info.set(field, initial[field] ?? '');
    }
    for (const key of PRD_SECTION_KEYS) {
      const section: SectionMap = new Y.Map();
      sections.set(newId(), section);
      section.set(SectionKey.Key, key);
      section.set(SectionKey.Body, initialBody(key));
    }
  }, origin);
  return true;
}

/** 문서 정보 한 칸을 고친다(PRD-2) */
export function setPrdInfo(
  doc: Y.Doc,
  field: PrdInfoField,
  value: string,
  origin?: unknown,
): boolean {
  const info = infoOf(doc);
  if (!info) {
    return false;
  }
  doc.transact(() => info.set(field, value), origin);
  return true;
}

export function selectPrdInfo(doc: Y.Doc): Record<PrdInfoField, string> {
  const info = infoOf(doc);
  return Object.fromEntries(
    PRD_INFO_FIELDS.map((field) => [field, info?.get(field) ?? '']),
  ) as Record<PrdInfoField, string>;
}

export interface PrdSectionView {
  readonly id: string;
  readonly key: PrdSectionKey;
  /** 절 번호(1~14) */
  readonly number: number;
  readonly title: string;
}

const SECTION_ORDER: ReadonlyMap<string, number> = new Map(
  PRD_SECTION_KEYS.map((key, index) => [key, index]),
);

function isSectionKey(value: unknown): value is PrdSectionKey {
  return typeof value === 'string' && SECTION_ORDER.has(value);
}

/** 절 번호 순 목록(PRD-3 · PRD-4). 본문은 prdSectionBody로 꺼낸다 */
export function selectPrdSections(doc: Y.Doc): PrdSectionView[] {
  const views: PrdSectionView[] = [];
  for (const [id, section] of sectionsOf(doc)?.entries() ?? []) {
    const key = section.get(SectionKey.Key);
    if (isSectionKey(key)) {
      const number = (SECTION_ORDER.get(key) ?? 0) + 1;
      views.push({ id, key, number, title: PRD_SECTIONS[key].title });
    }
  }
  return views.sort((a, b) => a.number - b.number);
}

/** 절 제목 "1. 개요"(편집기 머리 · 댓글 대상 이름) */
export function prdSectionTitle({ number, title }: PrdSectionView): string {
  return `${number}. ${title}`;
}

/** 절 본문. 편집 엔진(y-prosemirror)이 이 조각에 붙는다 */
export function prdSectionBody(
  doc: Y.Doc,
  sectionId: string,
): Y.XmlFragment | undefined {
  const body = sectionsOf(doc)?.get(sectionId)?.get(SectionKey.Body);
  return body instanceof Y.XmlFragment ? body : undefined;
}

type TextDelta = { insert: unknown; attributes?: Record<string, unknown> }[];

function textNodes(text: Y.XmlText): PrdNode[] {
  return (text.toDelta() as TextDelta).flatMap((op) =>
    typeof op.insert === 'string'
      ? [
          op.attributes
            ? { type: 'text', text: op.insert, marks: op.attributes }
            : { type: 'text', text: op.insert },
        ]
      : [],
  );
}

function childNodes(parent: Y.XmlFragment | Y.XmlElement): PrdNode[] {
  return parent.toArray().flatMap((child) => {
    if (child instanceof Y.XmlText) {
      return textNodes(child);
    }
    if (child instanceof Y.XmlElement) {
      return [
        {
          type: child.nodeName,
          attrs: child.getAttributes(),
          content: childNodes(child),
        } as PrdNode,
      ];
    }
    return [];
  });
}

/** 절 본문 조각 → 블록 JSON(저장 검증 · 투영의 입력) */
export function prdBodyJson(body: Y.XmlFragment): PrdNode[] {
  return childNodes(body);
}

/** Y.Doc → PRD JSON. Zod 검증 전이라 모양은 보장하지 않는다 */
export function prdJson(doc: Y.Doc): unknown {
  const sections: Record<string, unknown> = {};
  for (const [id, section] of sectionsOf(doc)?.entries() ?? []) {
    const body = section.get(SectionKey.Body);
    sections[id] = {
      key: section.get(SectionKey.Key),
      body: body instanceof Y.XmlFragment ? prdBodyJson(body) : body,
    };
  }
  return { info: infoOf(doc)?.toJSON() ?? {}, sections };
}

function collectAssets(nodes: readonly PrdNode[], into: Set<string>): void {
  for (const node of nodes) {
    if (node.type === PRD_IMAGE_NODE && 'attrs' in node) {
      const { assetId } = node.attrs as { assetId?: unknown };
      if (typeof assetId === 'string') {
        into.add(assetId);
      }
    }
    if ('content' in node) {
      collectAssets(node.content, into);
    }
  }
}

/** 본문에 넣은 이미지 asset_id(document_asset 투영, ERD E-9) */
export function prdAssetIds(prd: PrdContent): string[] {
  const ids = new Set<string>();
  for (const section of Object.values(prd.sections)) {
    collectAssets(section.body, ids);
  }
  return [...ids];
}
