import {
  type DocumentContent,
  PlanningKind,
  POLICY_CELL_PREFIX,
  POLICY_FORMAT_PREFIX,
  PRD_COLUMN_LABELS,
  PrdNode,
} from '@polaris/schema';
import { blocksText } from './block-text.ts';
import { PolicyKey } from './policy-structure.ts';
import { canonicalJson } from './projection.ts';
import { PRD_ROW_FIELD_PREFIX } from './version-compare-items.ts';

/** id · 종류처럼 사람이 읽을 내용이 아닌 칸. 비교 칸 목록에서 뺀다 */
const HIDDEN_FIELDS: ReadonlySet<string> = new Set([
  'type',
  'key',
  'table',
  'flow',
  'target',
  'clickTarget',
  PolicyKey.OverwriteMark,
]);

const FIELD_LABELS: Readonly<Record<string, string>> = {
  title: '이름',
  name: '이름',
  text: '텍스트',
  body: '본문',
  kind: '종류',
  stepType: '단계 종류',
  purpose: '목적',
  role: '역할',
  startCondition: '시작 조건',
  screenId: '화면 ID',
  screenPath: '화면 경로',
  start: '시작 화면',
  asset: '이미지',
  clickAction: '클릭 동작',
};

const PRD_LABELS: Readonly<Record<string, string>> = {
  ...PRD_COLUMN_LABELS,
  body: '본문',
};

const PRD_ROW_LABEL = '표 행';
const POLICY_COLUMN_FALLBACK = '칸';
const POLICY_FORMAT_SUFFIX = ' 서식';

const BlockBody = PrdNode.array();

export const isShownField = (key: string) => !HIDDEN_FIELDS.has(key);

/** 칸 값 → 평문. 블록 본문은 줄 단위 글자로, 비었으면 null */
export function fieldText(value: unknown): string | null {
  if (value === undefined || value === null) {
    return null;
  }
  if (typeof value === 'string') {
    return value === '' ? null : value;
  }
  if (typeof value === 'number' || typeof value === 'boolean') {
    return String(value);
  }
  const blocks = BlockBody.safeParse(value);
  if (blocks.success) {
    return blocksText(blocks.data) || null;
  }
  return canonicalJson(value);
}

function policyColumnTitle(
  columnId: string,
  contents: readonly DocumentContent[],
): string {
  for (const content of contents) {
    const title = content.items[columnId]?.[PolicyKey.Title];
    if (typeof title === 'string' && title !== '') {
      return title;
    }
  }
  return POLICY_COLUMN_FALLBACK;
}

function policyLabel(
  key: string,
  contents: readonly DocumentContent[],
): string | undefined {
  if (key.startsWith(POLICY_CELL_PREFIX)) {
    return policyColumnTitle(key.slice(POLICY_CELL_PREFIX.length), contents);
  }
  if (key.startsWith(POLICY_FORMAT_PREFIX)) {
    const title = policyColumnTitle(
      key.slice(POLICY_FORMAT_PREFIX.length),
      contents,
    );
    return `${title}${POLICY_FORMAT_SUFFIX}`;
  }
  return undefined;
}

function prdLabel(key: string): string | undefined {
  return key.startsWith(PRD_ROW_FIELD_PREFIX) ? PRD_ROW_LABEL : PRD_LABELS[key];
}

/** 칸 이름: 문서 종류별 이름(정책 셀은 열 이름, 이후 상태를 먼저 본다), 모르면 칸 키 그대로 */
export function fieldLabel(
  key: string,
  documentType: PlanningKind,
  contents: readonly DocumentContent[],
): string {
  const own =
    documentType === PlanningKind.enum.prd
      ? prdLabel(key)
      : documentType === PlanningKind.enum.policy
        ? policyLabel(key, contents)
        : undefined;
  return own ?? FIELD_LABELS[key] ?? key;
}
