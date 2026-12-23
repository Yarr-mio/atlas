import {
  type LinkTarget,
  type PlanningSuggestion,
  type PlanningSuggestionReason,
  PlanningSuggestionReasonKind,
} from '@polaris/schema';
import { ANCHOR_KIND_LABEL, targetKey, targetName } from '@/editors/links';

const Reason = PlanningSuggestionReasonKind.enum;
const KEY_SEPARATOR = ', ';
/** 사람이 적은 제목 · 브랜치 이름에서 나온 근거 */
const TYPED_REASONS: ReadonlySet<PlanningSuggestionReason['kind']> = new Set([
  Reason.title,
  Reason.branch_issue,
]);

/** 사람이 직접 켜고 끈 후보(suggestionKey마다) */
export type SuggestionPicks = Readonly<
  Record<string, { suggestion: PlanningSuggestion; picked: boolean }>
>;

export function suggestionKey({ target }: PlanningSuggestion): string {
  return targetKey(target.documentId, target.itemKey);
}

/** `FR-04 · 채팅 메시지 보내기`. 코드가 없으면 `화면 · 채팅방`처럼 유형을 앞에 둔다 */
export function suggestionName({ code, kind, label }: LinkTarget): string {
  return targetName({ code: code ?? ANCHOR_KIND_LABEL[kind], label });
}

/** 근거 태그 글자(D03) */
export function reasonLabel(reason: PlanningSuggestionReason): string {
  switch (reason.kind) {
    case Reason.branch_issue:
      return `브랜치 이슈 ${reason.issueKeys.join(KEY_SEPARATOR)}`;
    case Reason.folder_docs:
      return `같은 폴더 문서 ${reason.count}개가 연결`;
    case Reason.title:
      return '제목 일치';
  }
}

/** 브랜치 이슈 후보만 미리 체크하고(D-17), 사람이 바꾼 값이 있으면 그것을 따른다 */
export function isPicked(
  suggestion: PlanningSuggestion,
  picks: SuggestionPicks,
): boolean {
  return (
    picks[suggestionKey(suggestion)]?.picked ??
    suggestion.reasons.some(({ kind }) => kind === Reason.branch_issue)
  );
}

/**
 * 새로 온 후보 뒤에, 직접 켜고 끈 후보 가운데 빠진 것을 남긴다. 제목이나 새 폴더 이름을 고쳐도 고른 것이 말없이 사라지지 않는다.
 * 남긴 후보는 지금 제목 · 이름과 맞지 않으므로 거기서 나온 근거는 뺀다
 */
export function keepTouched(
  items: readonly PlanningSuggestion[],
  picks: SuggestionPicks,
): PlanningSuggestion[] {
  const shown = new Set(items.map(suggestionKey));
  const kept = Object.values(picks)
    .map(({ suggestion }) => suggestion)
    .filter((suggestion) => !shown.has(suggestionKey(suggestion)))
    .map(({ target, reasons }) => ({
      target,
      reasons: reasons.filter(({ kind }) => !TYPED_REASONS.has(kind)),
    }));
  return [...items, ...kept];
}
