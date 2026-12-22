import type { QaTcSheet } from '@polaris/schema';
import { cellText, copyRange } from '@/features/qa/lib/qa-tc-clipboard';
import {
  hasQaTcMention,
  mentionPlainText,
  type QaTcMentionMember,
} from '@/features/qa/lib/qa-tc-mention';
import {
  gridColumns,
  QaTcColumnKind,
  rangeBounds,
  type QaTcGridColumn,
  type QaTcRange,
} from '@/features/qa/lib/qa-tc-selection-range';
import { parseTsv, toTsv } from '@/features/qa/lib/qa-tc-tsv';
const Kind = QaTcColumnKind;

export function acceptsQaTcMention(column: QaTcGridColumn): boolean {
  return column.kind === Kind.cell || column.kind === Kind.note;
}

export function valueForColumn(
  column: QaTcGridColumn,
  value: string,
  members: readonly QaTcMentionMember[] = [],
): string {
  if (acceptsQaTcMention(column) || !hasQaTcMention(value)) {
    return value;
  }
  return mentionPlainText(value, members);
}

function storedMatrix(sheet: QaTcSheet, range: QaTcRange): string[][] {
  const columns = gridColumns(sheet);
  const bounds = rangeBounds(range);
  const rows: string[][] = [];
  for (let row = bounds.top; row <= bounds.bottom; row += 1) {
    const values: string[] = [];
    for (let col = bounds.left; col <= bounds.right; col += 1) {
      values.push(cellText(sheet, columns, { row, col }));
    }
    rows.push(values);
  }
  return rows;
}

function plainMatrix(
  matrix: readonly (readonly string[])[],
  members: readonly QaTcMentionMember[],
): string[][] {
  return matrix.map((row) =>
    row.map((value) => mentionPlainText(value, members)),
  );
}

export interface QaTcMentionCopy {
  plain: string;
  stored: string;
  hasMention: boolean;
}

/** 복사용 일반 텍스트와 저장 표기를 담은 전용 형식 */
export function mentionCopy(
  sheet: QaTcSheet,
  range: QaTcRange,
  members: readonly QaTcMentionMember[] = [],
): QaTcMentionCopy {
  const stored = storedMatrix(sheet, range);
  const plain = toTsv(plainMatrix(stored, members));
  const hasMention = stored.some((row) => row.some(hasQaTcMention));
  return {
    plain: hasMention ? plain : copyRange(sheet, range),
    stored: JSON.stringify({ plain, cells: stored }),
    hasMention,
  };
}

export function readMentionClipboard(
  custom: string,
  plain: string,
): string[][] | null {
  if (custom === '') {
    return null;
  }
  try {
    const parsed: unknown = JSON.parse(custom);
    if (
      typeof parsed !== 'object' ||
      parsed === null ||
      !('plain' in parsed) ||
      !('cells' in parsed) ||
      parsed.plain !== plain ||
      !Array.isArray(parsed.cells)
    ) {
      return null;
    }
    const cells = parsed.cells as unknown[];
    if (
      !cells.every(
        (row) =>
          Array.isArray(row) && row.every((cell) => typeof cell === 'string'),
      )
    ) {
      return null;
    }
    return cells;
  } catch {
    return null;
  }
}

/** 붙여넣을 행렬, 전용 형식이 있으면 저장 표기 사용 */
export function pasteMatrix(
  plain: string,
  custom: string,
): { matrix: string[][]; text: string } {
  const stored = readMentionClipboard(custom, plain);
  if (!stored) {
    return { matrix: parseTsv(plain), text: plain };
  }
  return { matrix: stored, text: toTsv(stored) };
}
