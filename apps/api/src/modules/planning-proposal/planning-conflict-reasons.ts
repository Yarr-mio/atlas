import {
  PRD_INFO_LABELS,
  PRD_SECTIONS,
  PrdInfoField,
  PrdSectionKey,
} from '@polaris/schema';
import { selectPrdSections } from '@polaris/doc-model';
import type * as Y from 'yjs';
import { snapshotYdocItemFields } from '@/modules/document/ydoc-item-snapshot.ts';
import { currentStartFrameId } from '@/modules/planning-proposal/planning-ops-screen-closure.ts';
import {
  type FindPolicyRow,
  policyRowFinder,
  refNameOf,
} from '@/modules/planning-proposal/planning-summary-text.ts';
import {
  ConflictKeyPrefix,
  START_FRAME_KEY,
} from '@/modules/planning-proposal/planning-target-hashes.ts';

/** 삭제 제안은 하위 항목마다 어긋날 수 있어 몇 개만 적는다 */
const MAX_REASONS = 5;
const KEY_SEPARATOR = ':';
const CHANGED_TARGET = '대상 항목이 바뀌었습니다';

function startReason(doc: Y.Doc): string {
  const current = currentStartFrameId(doc);
  if (current === null) {
    return '시작 화면 지정이 해제되었습니다';
  }
  const name = refNameOf(doc, current);
  const frame = name === undefined ? '이름 없는' : `'${name}'`;
  return `시작 화면이 이미 ${frame} 프레임으로 정해졌습니다`;
}

function itemReason(doc: Y.Doc, id: string, findRow: FindPolicyRow): string {
  const fields = snapshotYdocItemFields(doc, id);
  const isGone = Object.keys(fields).length === 0 || fields.deleted === true;
  const name = refNameOf(doc, id, findRow);
  const target = name === undefined ? '이름 없는 항목' : `'${name}' 항목`;
  return `${target}이 ${isGone ? '지워졌습니다' : '바뀌었습니다'}`;
}

function sectionReason(doc: Y.Doc, idOrKey: string): string {
  const section = selectPrdSections(doc).find(({ id }) => id === idOrKey);
  const key = PrdSectionKey.safeParse(section?.key ?? idOrKey);
  return key.success
    ? `'${PRD_SECTIONS[key.data].title}' 절이 바뀌었습니다`
    : 'PRD 절이 바뀌었습니다';
}

function infoReason(field: string): string {
  const parsed = PrdInfoField.safeParse(field);
  return parsed.success
    ? `문서 정보의 '${PRD_INFO_LABELS[parsed.data]}' 칸이 바뀌었습니다`
    : '문서 정보가 바뀌었습니다';
}

function cellReason(doc: Y.Doc, place: string, findRow: FindPolicyRow): string {
  const [rowId = '', columnId = ''] = place.split(KEY_SEPARATOR);
  const names = [rowId, columnId]
    .map((id) => refNameOf(doc, id, findRow))
    .filter((name) => name !== undefined);
  const target =
    names.length === 0 ? '이름 없는 셀' : `'${names.join(' · ')}' 셀`;
  const isLive = findRow(rowId)?.table.columns.some(
    ({ id }) => id === columnId,
  );
  return `${target}이 ${isLive ? '바뀌었습니다' : '지워졌습니다'}`;
}

type ReasonOf = (doc: Y.Doc, rest: string, findRow: FindPolicyRow) => string;

const REASONS: readonly (readonly [string, ReasonOf])[] = [
  [START_FRAME_KEY, startReason],
  [ConflictKeyPrefix.Item, itemReason],
  [ConflictKeyPrefix.PrdSection, sectionReason],
  [ConflictKeyPrefix.PrdInfo, (_doc, field) => infoReason(field)],
  [ConflictKeyPrefix.PolicyCell, cellReason],
  [
    ConflictKeyPrefix.DeleteClosure,
    () => '함께 지울 하위 항목이 늘거나 줄었습니다',
  ],
];

function reasonOf(doc: Y.Doc, key: string, findRow: FindPolicyRow): string {
  const found = REASONS.find(([prefix]) => key.startsWith(prefix));
  return found
    ? found[1](doc, key.slice(found[0].length), findRow)
    : CHANGED_TARGET;
}

/** 어긋난 대상의 내부 이름을 지금 문서에서 무엇이 어떻게 됐는지로 풀어 쓴다(#518) */
export function describeConflicts(
  doc: Y.Doc,
  keys: readonly string[],
): string[] {
  const findRow = policyRowFinder(doc);
  const reasons = [...new Set(keys.map((key) => reasonOf(doc, key, findRow)))];
  const rest = reasons.length - MAX_REASONS;
  return rest > 0
    ? [...reasons.slice(0, MAX_REASONS), `그 밖에 ${rest}건이 더 바뀌었습니다`]
    : reasons;
}
