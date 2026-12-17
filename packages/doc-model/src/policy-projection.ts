import {
  type AnchorKind,
  type DocItem,
  POLICY_CELL_PREFIX,
  PolicyCellValue,
  PolicyColumnRole,
  PolicyItemType,
} from '@polaris/schema';
import { blocksText } from './block-text.ts';
import { PolicyKey } from './policy-structure.ts';
import { ItemKey } from './structure.ts';

/** anchor로 투영할 항목 하나: 이름 · 코드와 content_hash에 넣을 칸 */
export interface AnchorSourceItem {
  itemKey: string;
  label: string;
  code: string | null;
  deleted: boolean;
  /** content_hash 입력 칸(순서 · 삭제 · 배치 제외) */
  fields: Record<string, unknown>;
  /** 문서 종류의 기본 anchor 종류와 다를 때만(화면 설계의 요소 · 설명 핀) */
  kind?: AnchorKind;
  /** "바뀜" 배지 판정 표시(TR-7 ②): 정책 행의 CSV 덮어쓰기 표시 */
  reviewMark?: string;
}

/** 화면 크기 칸은 내용이 아니라서 바뀌어도 "재검토 필요"를 띄우지 않는다 */
const LAYOUT_KEYS: ReadonlySet<string> = new Set([PolicyKey.RowHeight]);

type Items = Readonly<Record<string, DocItem>>;

interface RoleColumns {
  code?: string;
  name?: string;
}

function roleColumns(items: Items): Map<string, RoleColumns> {
  const columns = Object.entries(items)
    .filter(
      ([, item]) =>
        item[PolicyKey.Type] === PolicyItemType.enum.policy_column &&
        item.deleted !== true,
    )
    .sort(([a, x], [b, y]) =>
      x.pos === y.pos ? (a < b ? -1 : 1) : x.pos < y.pos ? -1 : 1,
    );
  const byTable = new Map<string, RoleColumns>();
  for (const [id, column] of columns) {
    const table = String(column[PolicyKey.Table]);
    const roles = byTable.get(table) ?? {};
    const role = column[PolicyKey.Role];
    if (role === PolicyColumnRole.enum.code) {
      roles.code ??= id;
    } else if (role === PolicyColumnRole.enum.name) {
      roles.name ??= id;
    }
    byTable.set(table, roles);
  }
  return byTable;
}

/** 셀 평문: 블록 본문은 줄바꿈으로 잇고, 예전 셀은 글자 그대로 */
function cellOf(item: DocItem, columnId: string | undefined): string {
  if (columnId === undefined) {
    return '';
  }
  const parsed = PolicyCellValue.safeParse(
    item[`${POLICY_CELL_PREFIX}${columnId}`],
  );
  if (!parsed.success) {
    return '';
  }
  return typeof parsed.data === 'string'
    ? parsed.data
    : blocksText(parsed.data);
}

function contentOf(item: DocItem): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(item).filter(
      ([key]) =>
        key !== ItemKey.Pos && key !== ItemKey.Deleted && !LAYOUT_KEYS.has(key),
    ),
  );
}

/** 정책 정의표는 정책 행만 anchor다. 이름은 정책명 칸, 코드는 정책 코드 칸(비었으면 null) */
export function policyAnchorItems(items: Items): AnchorSourceItem[] {
  const roles = roleColumns(items);
  return Object.entries(items)
    .filter(
      ([, item]) => item[PolicyKey.Type] === PolicyItemType.enum.policy_row,
    )
    .map(([itemKey, item]) => {
      const columns = roles.get(String(item[PolicyKey.Table])) ?? {};
      const code = cellOf(item, columns.code);
      const mark = item[PolicyKey.OverwriteMark];
      return {
        itemKey,
        label: cellOf(item, columns.name),
        code: code === '' ? null : code,
        deleted: item.deleted === true,
        fields: contentOf(item),
        ...(typeof mark === 'string' ? { reviewMark: mark } : {}),
      };
    });
}
