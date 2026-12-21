import { ScreenNodeType } from '@polaris/schema';
import * as Y from 'yjs';
import { prdSectionBody, prdSectionTitle, selectPrdSections } from './prd.ts';
import { SCREEN_NODE_LABEL } from './screens-commands.ts';
import { selectItem } from './selectors.ts';

/** 이름으로 읽는 항목 칸(앞 칸부터): 제목 · 요소 이름 · 글 */
const NAME_FIELDS = ['title', 'name', 'text'] as const;
const CODE_FIELD = 'code';
const TYPE_FIELD = 'type';
const SEPARATOR = ' · ';

function textOf(value: unknown): string | null {
  return typeof value === 'string' && value.trim() !== '' ? value.trim() : null;
}

/**
 * 댓글 대상 항목의 이름(CM-4, W10 결정 3+): 코드가 있으면 "FR-01 · 공고 저장",
 * 아니면 제목 · 요소 이름 · 글, 이름 없는 디자인 요소는 종류 이름. 항목이 없으면 null
 */
export function commentItemLabel(doc: Y.Doc, itemKey: string): string | null {
  const fields = selectItem(doc, itemKey)?.fields;
  if (!fields) {
    return null;
  }
  const name = NAME_FIELDS.map((key) => textOf(fields[key])).find(Boolean);
  const code = textOf(fields[CODE_FIELD]);
  if (code) {
    return name ? `${code}${SEPARATOR}${name}` : code;
  }
  const type = ScreenNodeType.safeParse(fields[TYPE_FIELD]);
  return name ?? (type.success ? SCREEN_NODE_LABEL[type.data] : null);
}

function isInside(fragment: Y.XmlFragment, type: Y.AbstractType<unknown>) {
  return (
    type === fragment ||
    (type._item !== null && Y.isParentOf(fragment, type._item))
  );
}

/** 블록 위치(Yjs 상대 위치)가 든 PRD 절의 제목 "1. 개요". 절 밖이면 null */
export function commentSectionLabel(
  doc: Y.Doc,
  position: Y.RelativePosition,
): string | null {
  const absolute = Y.createAbsolutePositionFromRelativePosition(position, doc);
  if (!absolute) {
    return null;
  }
  const section = selectPrdSections(doc).find(({ id }) => {
    const body = prdSectionBody(doc, id);
    return body !== undefined && isInside(body, absolute.type);
  });
  return section ? prdSectionTitle(section) : null;
}
