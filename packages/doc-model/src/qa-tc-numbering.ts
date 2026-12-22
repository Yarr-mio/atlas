const NUMBERED_NAME = /^(.*?)(\d+)$/u;
const PREFIX_GROUP = 1;
const DIGIT_GROUP = 2;
const NEXT_NUMBER = 1n;

interface NumberedName {
  prefix: string;
  digits: string;
  value: bigint;
}

export interface QaTcNamedRow {
  id: string;
  name: string;
}

function parseName(name: string): NumberedName | null {
  const match = NUMBERED_NAME.exec(name);
  if (!match) {
    return null;
  }
  const digits = match[DIGIT_GROUP] ?? '';
  return { prefix: match[PREFIX_GROUP] ?? '', digits, value: BigInt(digits) };
}

function formatNumber(value: bigint, width: number): string {
  return String(value).padStart(width, '0');
}

/** 접두사별 번호 이름을 행 순서대로 빈 번호 없이 다시 매긴 이름 */
export function renumberQaTcRows(
  before: readonly QaTcNamedRow[],
  after: readonly QaTcNamedRow[],
): Map<string, string> {
  const starts = new Map<string, bigint>();
  for (const row of before) {
    const parsed = parseName(row.name);
    if (!parsed) {
      continue;
    }
    const current = starts.get(parsed.prefix);
    if (current === undefined || parsed.value < current) {
      starts.set(parsed.prefix, parsed.value);
    }
  }
  const next = new Map<string, bigint>();
  const changes = new Map<string, string>();
  for (const row of after) {
    const parsed = parseName(row.name);
    if (!parsed) {
      continue;
    }
    const value = next.get(parsed.prefix) ?? starts.get(parsed.prefix);
    if (value === undefined) {
      continue;
    }
    next.set(parsed.prefix, value + NEXT_NUMBER);
    const name = `${parsed.prefix}${formatNumber(value, parsed.digits.length)}`;
    if (name !== row.name) {
      changes.set(row.id, name);
    }
  }
  return changes;
}
