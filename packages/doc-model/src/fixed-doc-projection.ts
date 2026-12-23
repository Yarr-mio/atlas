import {
  type DocumentContent,
  type FixedDevDocKind,
  type FixedDocItemKind,
  type ItemChange,
  ItemChangeKind,
} from '@polaris/schema';
import type * as Y from 'yjs';
import { apiSpecAnchors } from './api-spec-anchors.ts';
import { architectureAnchors } from './architecture-anchors.ts';
import { environmentAnchors } from './environment-anchors.ts';
import { erdAnchors } from './erd-anchors.ts';
import type { ContractDigest, FixedAnchor } from './fixed-doc-anchor.ts';
import { type FixedDocItems, fixedDocItems, live } from './fixed-doc-items.ts';
import { type AnchorProjection, canonicalJson } from './projection.ts';

const ANCHORS: Readonly<
  Record<FixedDevDocKind, (items: FixedDocItems) => FixedAnchor[]>
> = {
  api_spec: apiSpecAnchors,
  erd: erdAnchors,
  architecture: architectureAnchors,
  environment: environmentAnchors,
};

/** 저장할 문서 JSON → anchor(CM-4). 이름(위키링크 이름)은 label에 담고 code는 쓰지 않는다. digest는 content_hash 함수 */
export function projectFixedDoc(
  content: DocumentContent,
  kind: FixedDevDocKind,
  digest: ContractDigest,
): AnchorProjection<FixedDocItemKind>[] {
  return ANCHORS[kind](content.items).map((anchor) => ({
    itemKey: anchor.itemKey,
    kind: anchor.kind,
    label: anchor.name,
    code: null,
    deleted: anchor.deleted,
    content: canonicalJson(anchor.contract(digest)),
    reviewMark: null,
  }));
}

function changedCells(before: FixedAnchor, after: FixedAnchor): string[] {
  const keys = new Set([
    ...Object.keys(before.cells),
    ...Object.keys(after.cells),
  ]);
  return [...keys]
    .filter(
      (key) =>
        canonicalJson(before.cells[key]) !== canonicalJson(after.cells[key]),
    )
    .sort();
}

function changeOf(
  before: FixedAnchor | undefined,
  after: FixedAnchor,
): ItemChange | null {
  const was = before !== undefined && !before.deleted;
  const change = { itemKey: after.itemKey, label: after.name, code: null };
  if (was !== !after.deleted) {
    const kind = was ? ItemChangeKind.enum.deleted : ItemChangeKind.enum.added;
    return { ...change, kind, fields: [] };
  }
  const fields = was ? changedCells(before, after) : [];
  return fields.length === 0
    ? null
    : { ...change, kind: ItemChangeKind.enum.updated, fields };
}

/**
 * 직전 저장 → 이번 저장의 바뀐 anchor(CM-6). 추가 · 변경 · 삭제만 있고, 순서 · 카드 위치는 남기지 않는다.
 * 되돌려 살아난 항목은 추가로 본다
 */
export function diffFixedDoc(
  before: DocumentContent | null,
  after: DocumentContent,
  kind: FixedDevDocKind,
): ItemChange[] {
  const read = ANCHORS[kind];
  const previous = new Map(
    read(before?.items ?? {}).map((anchor) => [anchor.itemKey, anchor]),
  );
  const next = read(after.items);
  const changes = new Map<string, ItemChange>();
  for (const anchor of next) {
    const change = changeOf(previous.get(anchor.itemKey), anchor);
    if (change) {
      changes.set(anchor.itemKey, change);
    }
  }
  const cameOrWent = (id: string | undefined) => {
    const kindOf = id === undefined ? undefined : changes.get(id)?.kind;
    return kindOf !== undefined && kindOf !== ItemChangeKind.enum.updated;
  };
  return next.flatMap(({ itemKey, within }) => {
    const change = changes.get(itemKey);
    return change && !cameOrWent(within) ? [change] : [];
  });
}

/** 이름이 겹친 항목들의 id. 두 사람이 동시에 만들면 둘 다 남으므로 편집 화면이 이것으로 알린다 */
export function fixedDocDuplicates(
  doc: Y.Doc,
  kind: FixedDevDocKind,
): ReadonlySet<string> {
  const first = new Map<string, string>();
  const duplicated = new Set<string>();
  for (const anchor of live(ANCHORS[kind](fixedDocItems(doc)))) {
    const key = JSON.stringify([anchor.kind, anchor.uniqueName ?? anchor.name]);
    const same = first.get(key);
    if (same === undefined) {
      first.set(key, anchor.itemKey);
    } else {
      duplicated.add(same).add(anchor.itemKey);
    }
  }
  return duplicated;
}

/** 위키링크 `[[문서#이름]]`이 가리키는 살아 있는 항목(겹치면 첫 항목). 없으면 null */
export function findFixedDocItem(
  doc: Y.Doc,
  kind: FixedDevDocKind,
  name: string,
): string | null {
  return (
    live(ANCHORS[kind](fixedDocItems(doc))).find(
      (anchor) => anchor.name === name,
    )?.itemKey ?? null
  );
}
