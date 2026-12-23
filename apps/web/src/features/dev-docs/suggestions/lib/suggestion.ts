import {
  type LinkTarget,
  type PlanningSuggestion,
  type PlanningSuggestionReason,
  PlanningSuggestionReasonKind,
} from '@polaris/schema';
import { ANCHOR_KIND_LABEL, targetKey, targetName } from '@/editors/links';

const Reason = PlanningSuggestionReasonKind.enum;
const KEY_SEPARATOR = ', ';

/** 사람이 직접 켜고 끈 후보(targetKey → 체크) */
export type SuggestionPicks = Readonly<Record<string, boolean>>;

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
    picks[suggestionKey(suggestion)] ??
    suggestion.reasons.some(({ kind }) => kind === Reason.branch_issue)
  );
}
