import {
  AnchorKind,
  PRD_SCOPE_SUBHEADINGS,
  PRD_SECTION_KEYS,
  PrdSectionKey,
} from '@polaris/schema';
import { describe, expect, it } from 'vitest';
import * as Y from 'yjs';
import { checkDocument } from './json.ts';
import {
  hasPrd,
  prdBodyJson,
  prdSectionBody,
  seedPrd,
  selectPrdInfo,
  selectPrdSections,
  setPrdInfo,
} from './prd.ts';
import { projectDocument } from './projection.ts';
import { ensureSchemaVersion } from './structure.ts';

const ASSET_ID = '0193f6b0-0000-7000-8000-000000000001';
const HEADING_LEVEL = 2;
const SUBHEADING_LEVEL = 4;

function seeded(): Y.Doc {
  const doc = new Y.Doc();
  ensureSchemaVersion(doc);
  seedPrd(doc, { product: 'Atlas', author: '민석', writtenOn: '2026-12-14' });
  return doc;
}

function firstBody(doc: Y.Doc): Y.XmlFragment {
  const [first] = selectPrdSections(doc);
  const body = first ? prdSectionBody(doc, first.id) : undefined;
  if (!body) {
    throw new Error('절이 없다');
  }
  return body;
}

/** y-prosemirror가 만드는 모양: 블록 = XmlElement, 글자 = XmlText(서식은 속성) */
function heading(text: string): Y.XmlElement {
  const element = new Y.XmlElement('heading');
  element.setAttribute('level', HEADING_LEVEL as unknown as string);
  const content = new Y.XmlText();
  element.insert(0, [content]);
  content.insert(0, text, { strong: {} });
  return element;
}

function image(assetId: string): Y.XmlElement {
  const element = new Y.XmlElement('image');
  element.setAttribute('assetId', assetId);
  return element;
}

describe('PRD 문서 모델 (PRD-1 · 2 · 4)', () => {
  it('빈 PRD는 문서 정보 8칸과 14개 절을 번호 순으로 갖는다', () => {
    const doc = seeded();
    expect(selectPrdSections(doc).map((section) => section.key)).toEqual([
      ...PRD_SECTION_KEYS,
    ]);
    expect(selectPrdSections(doc)[9]).toMatchObject({
      number: 10,
      title: '성공 지표 (KPI)',
    });
    expect(selectPrdInfo(doc)).toMatchObject({
      docName: '',
      product: 'Atlas',
      author: '민석',
      writtenOn: '2026-12-14',
    });
  });

  it('5절 범위는 포함 · 제외 소제목과 빈 줄로 시작하고, 나머지 절은 비어 있다 (W4-D8)', () => {
    const doc = seeded();
    const bodies = selectPrdSections(doc).map((section) => {
      const body = prdSectionBody(doc, section.id);
      return { key: section.key, json: body ? prdBodyJson(body) : [] };
    });
    const scope = bodies.find((body) => body.key === PrdSectionKey.enum.scope);
    expect(scope?.json).toEqual(
      PRD_SCOPE_SUBHEADINGS.flatMap((title) => [
        {
          type: 'heading',
          attrs: { level: SUBHEADING_LEVEL },
          content: [{ type: 'text', text: title }],
        },
        { type: 'paragraph', attrs: {}, content: [] },
      ]),
    );
    expect(
      bodies.filter(
        (body) => body.key !== PrdSectionKey.enum.scope && body.json.length > 0,
      ),
    ).toEqual([]);
    expect(checkDocument(doc).ok).toBe(true);
  });

  it('이미 있는 PRD에는 다시 틀을 만들지 않는다', () => {
    const doc = seeded();
    const before = selectPrdSections(doc).map((section) => section.id);
    expect(seedPrd(doc, { product: '다른 이름' })).toBe(false);
    expect(selectPrdSections(doc).map((section) => section.id)).toEqual(before);
    expect(selectPrdInfo(doc).product).toBe('Atlas');
  });

  it('PRD가 아닌 문서에는 prd가 없다', () => {
    const doc = new Y.Doc();
    expect(hasPrd(doc)).toBe(false);
    ensureSchemaVersion(doc);
    const check = checkDocument(doc);
    expect(check.ok && check.content.prd).toBeUndefined();
  });

  it('문서 정보 칸을 고친다', () => {
    const doc = seeded();
    setPrdInfo(doc, 'docName', '알림 PRD');
    expect(selectPrdInfo(doc).docName).toBe('알림 PRD');
  });
});

describe('PRD 저장 검증 · 투영 (S-6 · S-3 · E-9)', () => {
  it('본문 블록 JSON이 검증을 통과하고 절마다 section anchor가 된다', () => {
    const doc = seeded();
    firstBody(doc).insert(0, [heading('개요 제목'), image(ASSET_ID)]);
    const check = checkDocument(doc);
    expect(check.ok).toBe(true);
    if (!check.ok) {
      return;
    }
    const [first] = selectPrdSections(doc);
    expect(first && check.content.prd?.sections[first.id]?.body).toEqual([
      {
        type: 'heading',
        attrs: { level: HEADING_LEVEL },
        content: [{ type: 'text', text: '개요 제목', marks: { strong: {} } }],
      },
      { type: 'image', attrs: { assetId: ASSET_ID } },
    ]);
    const projection = projectDocument(check.content, 'prd');
    const sections = projection.anchors.filter(
      (anchor) => anchor.kind === AnchorKind.enum.section,
    );
    expect(sections).toHaveLength(PRD_SECTION_KEYS.length);
    expect(sections.find((anchor) => anchor.itemKey === first?.id)?.label).toBe(
      '개요',
    );
    expect(projection.assets).toEqual([ASSET_ID]);
  });

  it('절 본문이 바뀌면 그 절 anchor 내용만 바뀐다', () => {
    const doc = seeded();
    const before = checkDocument(doc);
    firstBody(doc).insert(0, [heading('새 내용')]);
    const after = checkDocument(doc);
    if (!before.ok || !after.ok) {
      throw new Error('검증 실패');
    }
    const contentOf = (content: typeof before.content) =>
      projectDocument(content, 'prd').anchors.map((anchor) => anchor.content);
    const changed = contentOf(before.content).filter(
      (content, index) => content !== contentOf(after.content)[index],
    );
    expect(changed).toHaveLength(1);
  });

  it('모르는 블록 · asset_id 없는 이미지는 검증에 실패한다', () => {
    const doc = seeded();
    firstBody(doc).insert(0, [new Y.XmlElement('script')]);
    expect(checkDocument(doc).ok).toBe(false);

    const other = seeded();
    firstBody(other).insert(0, [image('not-a-uuid')]);
    expect(checkDocument(other).ok).toBe(false);
  });
});
