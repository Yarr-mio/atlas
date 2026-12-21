import { prdSectionBody, selectPrdSections } from '@polaris/doc-model';
import { PRD_IMAGE_NODE, PrdNodeType } from '@polaris/schema';
import * as Y from 'yjs';

/** 글자 조각과 서식(y-prosemirror 모양: 서식 이름 → 속성) */
export type SeedRun = readonly [string, Record<string, object>?];

function sectionBody(doc: Y.Doc, sectionIndex: number): Y.XmlFragment {
  const section = selectPrdSections(doc)[sectionIndex];
  const body = section ? prdSectionBody(doc, section.id) : undefined;
  if (!body) {
    throw new Error(`${sectionIndex}번째 절 본문이 없다`);
  }
  return body;
}

/** 절 본문 끝에 서식 있는 문단을 넣는다(편집기가 쓰는 모양: 문단 하나에 XmlText 하나) */
export function appendPrdParagraph(
  doc: Y.Doc,
  sectionIndex: number,
  runs: readonly SeedRun[],
): void {
  const body = sectionBody(doc, sectionIndex);
  const paragraph = new Y.XmlElement(PrdNodeType.enum.paragraph);
  const text = new Y.XmlText();
  paragraph.insert(0, [text]);
  doc.transact(() => {
    body.insert(body.length, [paragraph]);
    runs.forEach(([value, marks]) => text.insert(text.length, value, marks));
  });
}

/** 절 본문 끝에 이미지 블록을 넣는다 */
export function appendPrdImage(
  doc: Y.Doc,
  sectionIndex: number,
  assetId: string,
): void {
  const body = sectionBody(doc, sectionIndex);
  const image = new Y.XmlElement(PRD_IMAGE_NODE);
  image.setAttribute('assetId', assetId);
  doc.transact(() => body.insert(body.length, [image]));
}
