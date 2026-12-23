import {
  type LinkTarget,
  type PlanningSuggestion,
  type PlanningSuggestionReason,
  PlanningSuggestionReasonKind,
} from '@polaris/schema';

/** 브랜치 이슈가 아닌 후보(미리 체크하지 않는 것)를 보이는 최대 수. 창 하나에 들어갈 만큼만 */
export const WEAK_SUGGESTION_LIMIT = 8;
/** 한 글자는 어디에나 들어 있어 제목 일치로 보지 않는다 */
const TITLE_WORD_MIN = 2;
const NOT_WORD = /[^\p{L}\p{N}]+/u;

const Kind = PlanningSuggestionReasonKind.enum;

/** 후보 하나에 대한 근거 한 조각. 같은 항목의 조각은 mergeSuggestions가 합친다 */
export type SuggestionEvidence = { target: LinkTarget } & (
  | { kind: typeof Kind.branch_issue; issueKey: string }
  | { kind: typeof Kind.folder_docs; devDocId: string }
  | { kind: typeof Kind.title; words: number }
);

interface Collected {
  target: LinkTarget;
  issueKeys: Set<string>;
  devDocIds: Set<string>;
  words: number;
}

function normalized(text: string): string {
  return text.normalize('NFC').toLowerCase();
}

/** 제목 속 낱말(소문자, 겹침 없이) */
export function titleWords(title: string): string[] {
  const words = normalized(title)
    .split(NOT_WORD)
    .filter((word) => [...word].length >= TITLE_WORD_MIN);
  return [...new Set(words)];
}

/** 이름에 들어 있는 제목 낱말 수 */
export function matchedWords(label: string, words: readonly string[]): number {
  const name = normalized(label);
  return words.filter((word) => name.includes(word)).length;
}

function add(into: Collected, evidence: SuggestionEvidence): void {
  switch (evidence.kind) {
    case Kind.branch_issue:
      into.issueKeys.add(evidence.issueKey);
      break;
    case Kind.folder_docs:
      into.devDocIds.add(evidence.devDocId);
      break;
    case Kind.title:
      into.words = Math.max(into.words, evidence.words);
      break;
  }
}

function collect(evidence: readonly SuggestionEvidence[]): Collected[] {
  const byItem = new Map<string, Collected>();
  for (const piece of evidence) {
    const { documentId, itemKey } = piece.target;
    const key = `${documentId}:${itemKey}`;
    const found = byItem.get(key) ?? {
      target: piece.target,
      issueKeys: new Set(),
      devDocIds: new Set(),
      words: 0,
    };
    add(found, piece);
    byItem.set(key, found);
  }
  return [...byItem.values()];
}

/** 근거가 강한 순: 브랜치 이슈 → 이은 폴더 문서 수 → 맞은 낱말 수 */
function byStrength(a: Collected, b: Collected): number {
  return (
    Number(b.issueKeys.size > 0) - Number(a.issueKeys.size > 0) ||
    b.devDocIds.size - a.devDocIds.size ||
    b.words - a.words
  );
}

function reasonsOf({
  issueKeys,
  devDocIds,
  words,
}: Collected): PlanningSuggestionReason[] {
  const reasons: PlanningSuggestionReason[] = [];
  if (issueKeys.size > 0) {
    reasons.push({ kind: Kind.branch_issue, issueKeys: [...issueKeys] });
  }
  if (devDocIds.size > 0) {
    reasons.push({ kind: Kind.folder_docs, count: devDocIds.size });
  }
  if (words > 0) {
    reasons.push({ kind: Kind.title });
  }
  return reasons;
}

/** 같은 항목은 하나로 합쳐 근거를 모두 싣고(D-17), 약한 후보는 상한까지만 남긴다 */
export function mergeSuggestions(
  evidence: readonly SuggestionEvidence[],
): PlanningSuggestion[] {
  const sorted = collect(evidence).sort(byStrength);
  const strong = sorted.filter(({ issueKeys }) => issueKeys.size > 0);
  const weak = sorted.slice(
    strong.length,
    strong.length + WEAK_SUGGESTION_LIMIT,
  );
  return [...strong, ...weak].map((item) => ({
    target: item.target,
    reasons: reasonsOf(item),
  }));
}
