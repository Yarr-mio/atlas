import { QaTcColumnType } from '@polaris/schema';

export const QaTcSlashKind = {
  format: 'format',
  column: 'column',
} as const;

export const QA_TC_PERSON_AT = '@';

export const QaTcFormatId = {
  bullet: 'bullet',
  ordered: 'ordered',
  codeBlock: 'code-block',
  bold: 'bold',
  italic: 'italic',
  strike: 'strike',
  inlineCode: 'inline-code',
} as const;
export type QaTcFormatId = (typeof QaTcFormatId)[keyof typeof QaTcFormatId];

export type QaTcSlashPick =
  | { kind: typeof QaTcSlashKind.format; id: QaTcFormatId }
  | { kind: typeof QaTcSlashKind.column; type: QaTcColumnType };

export interface QaTcSlashItem {
  id: string;
  label: string;
  group: string;
  keys: string;
  pick: QaTcSlashPick;
}

export const QA_TC_TEXT_GROUP = '텍스트';
export const QA_TC_TYPE_GROUP = '칸 종류';
export const QA_TC_TEXT_LABEL = '텍스트';

const FORMAT_ITEMS: readonly QaTcSlashItem[] = [
  formatItem(QaTcFormatId.bullet, '글머리 목록', 'bullet list'),
  formatItem(QaTcFormatId.ordered, '번호 목록', 'ordered numbered list'),
  formatItem(QaTcFormatId.codeBlock, '코드 블록', 'code block'),
  formatItem(QaTcFormatId.bold, '굵게', 'bold'),
  formatItem(QaTcFormatId.italic, '기울임', 'italic'),
  formatItem(QaTcFormatId.strike, '취소선', 'strike'),
  formatItem(QaTcFormatId.inlineCode, '인라인 코드', 'inline code'),
];

const TEXT_COLUMN: QaTcSlashItem = {
  ...columnItem(QaTcColumnType.text, QA_TC_TEXT_LABEL, 'text'),
  group: '',
};

const COLUMN_ITEMS: readonly QaTcSlashItem[] = [
  columnItem(QaTcColumnType.status, 'Status', 'status'),
  columnItem(QaTcColumnType.select, 'Select', 'select'),
  columnItem(QaTcColumnType.person, 'Person', 'person'),
  columnItem(QaTcColumnType.date, 'Date', 'date'),
  columnItem(QaTcColumnType.url, 'URL', 'url'),
];

function formatItem(
  id: QaTcFormatId,
  label: string,
  keys: string,
): QaTcSlashItem {
  return {
    id,
    label,
    group: QA_TC_TEXT_GROUP,
    keys,
    pick: { kind: QaTcSlashKind.format, id },
  };
}

function columnItem(
  type: QaTcColumnType,
  label: string,
  keys: string,
): QaTcSlashItem {
  return {
    id: type,
    label,
    group: QA_TC_TYPE_GROUP,
    keys,
    pick: { kind: QaTcSlashKind.column, type },
  };
}

function matches(item: QaTcSlashItem, query: string): boolean {
  if (query === '') {
    return true;
  }
  return (
    item.label.toLowerCase().includes(query) ||
    item.keys.includes(query) ||
    item.id.includes(query)
  );
}

/** `/` 검색어에 맞는 텍스트 서식과 칸 종류 */
export function qaTcSlashItems(
  query: string,
  columnsOnly: boolean,
): QaTcSlashItem[] {
  const source = columnsOnly
    ? [TEXT_COLUMN, ...COLUMN_ITEMS]
    : [...FORMAT_ITEMS, ...COLUMN_ITEMS];
  return source.filter((item) => matches(item, query));
}

/** Enter로 고를 첫 항목, 이름이 검색어로 시작하는 것 우선 */
export function qaTcSlashBestIndex(
  items: readonly QaTcSlashItem[],
  query: string,
): number {
  const byLabel = items.findIndex((item) =>
    item.label.toLowerCase().startsWith(query),
  );
  if (byLabel >= 0) {
    return byLabel;
  }
  const byKey = items.findIndex((item) =>
    item.keys.split(' ').some((key) => key.startsWith(query)),
  );
  return Math.max(byKey, 0);
}

export function slashQuery(value: string): string | null {
  if (!value.startsWith('/')) {
    return null;
  }
  return value.slice(1).trim().toLowerCase();
}
