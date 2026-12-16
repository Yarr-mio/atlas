import { SCREEN_DESCRIPTION_TYPE } from '@polaris/schema';
import type * as Y from 'yjs';
import { insertItem } from './commands.ts';
import {
  isScreenDescription,
  ScreenDescriptionKey,
} from './screens-descriptions.ts';
import { liveScreenNode, ScreenKey } from './screens-structure.ts';
import { isLive, type ItemMap, itemsOf, ItemKey, textAt } from './structure.ts';

/** 디스크립션 제목 · 내용 */
export interface ScreenDescriptionText {
  readonly title: string;
  readonly body: string;
}

function liveDescription(doc: Y.Doc, id: string): ItemMap | undefined {
  const item = itemsOf(doc).get(id);
  return item && isScreenDescription(item) && isLive(item) ? item : undefined;
}

/**
 * 노드에 디스크립션을 붙인다(DS-1 · DS-2 · CV-31). 맨 뒤(가장 최근)에 생겨 요소면 그 프레임의 다음 번호 핀이 된다.
 * 살아 있는 노드가 아니면 null
 */
export function addScreenDescription(
  doc: Y.Doc,
  target: string,
  text: ScreenDescriptionText,
  origin?: unknown,
): string | null {
  if (!liveScreenNode(doc, target)) {
    return null;
  }
  const id = crypto.randomUUID();
  insertItem(
    doc,
    {
      id,
      fields: {
        [ScreenKey.Type]: SCREEN_DESCRIPTION_TYPE,
        [ScreenDescriptionKey.Target]: target,
        [ScreenDescriptionKey.Title]: text.title,
        [ScreenDescriptionKey.Body]: text.body,
      },
    },
    origin,
  );
  return id;
}

/** 제목 · 내용을 넘긴 칸만 고친다(DS-4 `설명 편집`). 없는 디스크립션이면 false */
export function updateScreenDescription(
  doc: Y.Doc,
  id: string,
  text: Partial<ScreenDescriptionText>,
  origin?: unknown,
): boolean {
  const item = liveDescription(doc, id);
  if (!item) {
    return false;
  }
  doc.transact(() => {
    if (text.title !== undefined) {
      item.set(ScreenDescriptionKey.Title, text.title);
    }
    if (text.body !== undefined) {
      item.set(ScreenDescriptionKey.Body, text.body);
    }
  }, origin);
  return true;
}

/** 디스크립션 하나를 지운다(DS-4 `설명 삭제`, 소프트 삭제라 ⌘Z로 돌아온다). 없으면 false */
export function deleteScreenDescription(
  doc: Y.Doc,
  id: string,
  origin?: unknown,
): boolean {
  const item = liveDescription(doc, id);
  if (!item) {
    return false;
  }
  doc.transact(() => item.set(ItemKey.Deleted, true), origin);
  return true;
}

/**
 * 그 노드들에 붙은 살아 있는 디스크립션을 지운다(DS-6). 노드 삭제와 같은 트랜잭션 안에서 불러 ⌘Z 한 번에 함께 돌아온다.
 * 데이터는 소프트 삭제로 남아 다른 문서 연결이 "삭제된 항목"을 보일 수 있다(TR-5)
 */
export function deleteDescriptionsOf(
  doc: Y.Doc,
  nodeIds: ReadonlySet<string>,
): void {
  for (const item of itemsOf(doc).values()) {
    if (
      isScreenDescription(item) &&
      isLive(item) &&
      nodeIds.has(textAt(item, ScreenDescriptionKey.Target))
    ) {
      item.set(ItemKey.Deleted, true);
    }
  }
}
