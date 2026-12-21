import {
  type DocItem,
  type DocumentContent,
  type ItemChange,
  ItemChangeKind,
  type PlanningKind,
  type VersionChange,
  VersionChangeKind,
  type VersionFieldChange,
} from '@polaris/schema';
import { diffItems } from './diff.ts';
import {
  fieldLabel,
  fieldText,
  isShownField,
} from './version-compare-fields.ts';
import {
  type CompareItem,
  versionCompareItems,
} from './version-compare-items.ts';

type Side = Map<string, CompareItem>;

const KIND_OF: Readonly<Record<ItemChangeKind, VersionChangeKind>> = {
  added: VersionChangeKind.enum.added,
  restored: VersionChangeKind.enum.added,
  updated: VersionChangeKind.enum.updated,
  moved: VersionChangeKind.enum.moved,
  deleted: VersionChangeKind.enum.deleted,
};

/** diffItems 입력: anchor 칸 + 순서 · 삭제만 둔 항목 */
function asContent(side: Side, meta: DocumentContent['meta']): DocumentContent {
  const items: Record<string, DocItem> = {};
  for (const [itemKey, item] of side) {
    items[itemKey] = { ...item.fields, pos: item.pos, deleted: item.deleted };
  }
  return { meta, items, links: {} };
}

/** 비교한 항목 하나의 양쪽과 변화 종류 */
interface Ends {
  kind: VersionChangeKind;
  before: CompareItem | undefined;
  after: CompareItem | undefined;
}

/** 칸 목록: 바뀐 칸(키 순), 추가는 이후의 내용 칸, 삭제는 이전의 내용 칸(문서에 쓴 칸 순) */
function fieldKeys(
  change: ItemChange,
  { kind, before, after }: Ends,
): string[] {
  switch (kind) {
    case VersionChangeKind.enum.updated:
      return change.fields;
    case VersionChangeKind.enum.added:
      return Object.keys(after?.fields ?? {});
    case VersionChangeKind.enum.deleted:
      return Object.keys(before?.fields ?? {});
    case VersionChangeKind.enum.moved:
      return [];
  }
}

interface Context {
  documentType: PlanningKind;
  contents: readonly DocumentContent[];
}

function fieldChanges(
  keys: readonly string[],
  { kind, before, after }: Ends,
  { documentType, contents }: Context,
): VersionFieldChange[] {
  return keys
    .filter(isShownField)
    .map((key) => ({
      key,
      label: fieldLabel(key, documentType, contents),
      before:
        kind === VersionChangeKind.enum.added
          ? null
          : fieldText(before?.fields[key]),
      after:
        kind === VersionChangeKind.enum.deleted
          ? null
          : fieldText(after?.fields[key]),
    }))
    .filter((field) => field.before !== field.after);
}

/** 보이는 칸이 하나도 안 바뀐 변경: 순서가 바뀌었으면 이동, 아니면 뺀다(숨김 칸만 바뀜) */
function visibleKind(
  { kind, before, after }: Ends,
  fields: readonly VersionFieldChange[],
): VersionChangeKind | null {
  if (kind !== VersionChangeKind.enum.updated || fields.length > 0) {
    return kind;
  }
  return before?.pos === after?.pos ? null : VersionChangeKind.enum.moved;
}

/**
 * 두 상태의 anchor 단위 비교(C15-2 · CD-28): 문서 종류별 anchor 항목만 diffItems로 견준다.
 * 추가 · 삭제 · 변경(바뀐 칸과 앞뒤 평문) · 이동(순서만, 변경 아님). 지웠다 되살린 항목은 추가다.
 * 숨김 칸(클릭 대상 · 덮어쓰기 표시 등)만 바뀐 항목은 결과에 없다.
 * 결과의 itemKey · anchorKind는 기획 변경 알림(CD-20)이 그대로 쓴다
 */
export function compareVersions(
  before: DocumentContent,
  after: DocumentContent,
  documentType: PlanningKind,
): VersionChange[] {
  const from = versionCompareItems(before, documentType);
  const to = versionCompareItems(after, documentType);
  const context: Context = { documentType, contents: [after, before] };
  return diffItems(
    asContent(from, before.meta),
    asContent(to, after.meta),
  ).flatMap((change) => {
    const ends: Ends = {
      kind: KIND_OF[change.kind],
      before: from.get(change.itemKey),
      after: to.get(change.itemKey),
    };
    const shown = ends.after ?? ends.before;
    if (!shown) {
      return [];
    }
    const fields = fieldChanges(fieldKeys(change, ends), ends, context);
    const kind = visibleKind(ends, fields);
    if (!kind) {
      return [];
    }
    return [
      {
        itemKey: change.itemKey,
        anchorKind: shown.kind,
        kind,
        label: shown.label,
        code: shown.code,
        fields,
      },
    ];
  });
}
