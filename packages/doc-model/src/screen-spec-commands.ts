import {
  ACCEPTANCE_FIELDS,
  type AcceptanceFields,
  FEATURE_SPEC_FIELDS,
  type FeatureSpecFields,
  ScreenSpecType,
  ScreenStateKind,
} from '@polaris/schema';
import type * as Y from 'yjs';
import { insertItem } from './commands.ts';
import { ScreenSpecKey, screenSpecTypeOf } from './screen-spec.ts';
import { isScreenDescription } from './screens-descriptions.ts';
import { liveScreenNode, ScreenKey } from './screens-structure.ts';
import {
  isLive,
  type ItemFields,
  type ItemMap,
  itemsOf,
  ItemKey,
  textAt,
} from './structure.ts';

export interface ScreenStateInput {
  readonly name: string;
  readonly kind: ScreenStateKind;
}

export function liveSpecItem(
  doc: Y.Doc,
  id: string,
  type: ScreenSpecType,
): ItemMap | undefined {
  const item = itemsOf(doc).get(id);
  return item && isLive(item) && screenSpecTypeOf(item) === type
    ? item
    : undefined;
}

/** 기능 명세를 이을 수 있는 대상: 살아 있는 화면 · 요소 또는 디스크립션 */
function isLiveTarget(doc: Y.Doc, id: string): boolean {
  if (liveScreenNode(doc, id)) {
    return true;
  }
  const item = itemsOf(doc).get(id);
  return item !== undefined && isScreenDescription(item) && isLive(item);
}

export function create(
  doc: Y.Doc,
  fields: ItemFields,
  origin?: unknown,
): string {
  const id = crypto.randomUUID();
  insertItem(doc, { id, fields }, origin);
  return id;
}

/** 넘긴 칸만 고친다. 없는 항목이면 false */
export function patchItem(
  doc: Y.Doc,
  item: ItemMap | undefined,
  patch: ItemFields,
  origin?: unknown,
): boolean {
  if (!item) {
    return false;
  }
  doc.transact(() => {
    for (const [key, value] of Object.entries(patch)) {
      item.set(key, value);
    }
  }, origin);
  return true;
}

export function softDelete(
  doc: Y.Doc,
  item: ItemMap | undefined,
  origin?: unknown,
): boolean {
  if (!item) {
    return false;
  }
  doc.transact(() => item.set(ItemKey.Deleted, true), origin);
  return true;
}

/** `상태 추가`(SP-2): 살아 있는 화면 · 요소에 화면 상태를 붙인다. 아니면 null */
export function addScreenState(
  doc: Y.Doc,
  owner: string,
  input: ScreenStateInput,
  origin?: unknown,
): string | null {
  if (!liveScreenNode(doc, owner)) {
    return null;
  }
  return create(
    doc,
    {
      [ScreenKey.Type]: ScreenSpecType.enum.screen_state,
      [ScreenSpecKey.Owner]: owner,
      [ScreenSpecKey.Name]: input.name,
      [ScreenSpecKey.Kind]: ScreenStateKind.parse(input.kind),
    },
    origin,
  );
}

/** 상태 편집(SP-2): 이름 · 종류 중 넘긴 칸만 */
export function updateScreenState(
  doc: Y.Doc,
  id: string,
  patch: Partial<ScreenStateInput>,
  origin?: unknown,
): boolean {
  const fields: Record<string, string> = {};
  if (patch.name !== undefined) {
    fields[ScreenSpecKey.Name] = patch.name;
  }
  if (patch.kind !== undefined) {
    fields[ScreenSpecKey.Kind] = ScreenStateKind.parse(patch.kind);
  }
  return patchItem(
    doc,
    liveSpecItem(doc, id, ScreenSpecType.enum.screen_state),
    fields,
    origin,
  );
}

export function deleteScreenState(
  doc: Y.Doc,
  id: string,
  origin?: unknown,
): boolean {
  return softDelete(
    doc,
    liveSpecItem(doc, id, ScreenSpecType.enum.screen_state),
    origin,
  );
}

const EMPTY_FEATURE: FeatureSpecFields = Object.fromEntries(
  FEATURE_SPEC_FIELDS.map((key) => [key, '']),
) as FeatureSpecFields;

function useFields(feature: string, target: string): ItemFields {
  return {
    [ScreenKey.Type]: ScreenSpecType.enum.feature_use,
    [ScreenSpecKey.Feature]: feature,
    [ScreenSpecKey.Target]: target,
  };
}

/**
 * `기능 추가`(SP-3): 새 기능 명세를 만들고 그 화면 · 요소 · 디스크립션에 잇는다(한 트랜잭션, ⌘Z 한 번).
 * 대상이 살아 있지 않으면 null
 */
export function addFeatureSpec(
  doc: Y.Doc,
  target: string,
  fields: Partial<FeatureSpecFields>,
  origin?: unknown,
): string | null {
  if (!isLiveTarget(doc, target)) {
    return null;
  }
  let id = '';
  doc.transact(() => {
    id = create(doc, {
      [ScreenKey.Type]: ScreenSpecType.enum.feature_spec,
      ...EMPTY_FEATURE,
      ...fields,
    });
    create(doc, useFields(id, target));
  }, origin);
  return id;
}

/** 기능 편집(SP-3 · SP-8): 넘긴 글 칸만. 그 기능을 쓰는 모든 화면에 함께 보인다 */
export function updateFeatureSpec(
  doc: Y.Doc,
  id: string,
  patch: Partial<FeatureSpecFields>,
  origin?: unknown,
): boolean {
  return patchItem(
    doc,
    liveSpecItem(doc, id, ScreenSpecType.enum.feature_spec),
    patch,
    origin,
  );
}

/** 그 (기능, 대상) 쌍의 살아 있는 연결 항목. 동시 편집으로 둘 이상일 수 있다 */
function liveUses(doc: Y.Doc, feature: string, target: string): ItemMap[] {
  return [...itemsOf(doc).values()].filter(
    (item) =>
      isLive(item) &&
      screenSpecTypeOf(item) === ScreenSpecType.enum.feature_use &&
      textAt(item, ScreenSpecKey.Feature) === feature &&
      textAt(item, ScreenSpecKey.Target) === target,
  );
}

/**
 * `기존 기능 연결`(SP-3): 다른 화면에서 만든 기능 명세를 이 대상에도 잇는다(재사용, 내용은 하나).
 * 기능 · 대상이 살아 있지 않거나 이미 이었으면 null
 */
export function linkFeatureSpec(
  doc: Y.Doc,
  feature: string,
  target: string,
  origin?: unknown,
): string | null {
  if (
    !liveSpecItem(doc, feature, ScreenSpecType.enum.feature_spec) ||
    !isLiveTarget(doc, target) ||
    liveUses(doc, feature, target).length > 0
  ) {
    return null;
  }
  return create(doc, useFields(feature, target), origin);
}

/**
 * 기능 연결 해제: 그 대상에서만 뗀다(동시 편집으로 같은 쌍이 여럿이면 모두). 기능 명세는 남아 다시 이을 수 있다.
 * 이은 적이 없으면 false
 */
export function unlinkFeatureSpec(
  doc: Y.Doc,
  feature: string,
  target: string,
  origin?: unknown,
): boolean {
  const uses = liveUses(doc, feature, target);
  if (uses.length === 0) {
    return false;
  }
  doc.transact(() => {
    uses.forEach((use) => use.set(ItemKey.Deleted, true));
  }, origin);
  return true;
}

/** 인수 기준 추가(SP-7). 기능 명세가 살아 있지 않으면 null */
export function addAcceptance(
  doc: Y.Doc,
  feature: string,
  fields: AcceptanceFields,
  origin?: unknown,
): string | null {
  if (!liveSpecItem(doc, feature, ScreenSpecType.enum.feature_spec)) {
    return null;
  }
  return create(
    doc,
    {
      [ScreenKey.Type]: ScreenSpecType.enum.acceptance_criterion,
      [ScreenSpecKey.Feature]: feature,
      ...Object.fromEntries(ACCEPTANCE_FIELDS.map((key) => [key, fields[key]])),
    },
    origin,
  );
}

/** `기준 편집`(SP-7): 넘긴 칸만 */
export function updateAcceptance(
  doc: Y.Doc,
  id: string,
  patch: Partial<AcceptanceFields>,
  origin?: unknown,
): boolean {
  return patchItem(
    doc,
    liveSpecItem(doc, id, ScreenSpecType.enum.acceptance_criterion),
    patch,
    origin,
  );
}

export function deleteAcceptance(
  doc: Y.Doc,
  id: string,
  origin?: unknown,
): boolean {
  return softDelete(
    doc,
    liveSpecItem(doc, id, ScreenSpecType.enum.acceptance_criterion),
    origin,
  );
}
